import { createClient } from '@supabase/supabase-js'
const URL = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
export const sb = createClient(URL, KEY)
export const LIMIT = 50 * 1024 * 1024, PAGE = 8
export const TYPES = { 'image/jpeg':'image','image/png':'image','image/webp':'image','image/gif':'image','video/mp4':'video','video/webm':'video','video/quicktime':'video' }
const SEL = '*, profiles(name,avatar_url), likes(count), comments(count)'

export const onAuth = cb => { sb.auth.getSession().then(({ data }) => cb(data.session?.user ?? null)); const { data } = sb.auth.onAuthStateChange((_, s) => cb(s?.user ?? null)); return () => data.subscription.unsubscribe() }
export const signInEmail = email => sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin } })
export const signInGoogle = () => sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })
export const signOut = () => sb.auth.signOut()

export async function listPosts(before, userId) {
  let q = sb.from('posts').select(SEL).order('created_at', { ascending: false }).limit(PAGE)
  if (before) q = q.lt('created_at', before)
  if (userId) q = q.eq('user_id', userId)
  const { data, error } = await q; if (error) throw error; return data
}
export async function getPost(id) { const { data } = await sb.from('posts').select(SEL).eq('id', id).maybeSingle(); return data }
export async function myLikes(ids, uid) { if (!uid || !ids.length) return []; const { data } = await sb.from('likes').select('post_id').eq('user_id', uid).in('post_id', ids); return (data || []).map(l => l.post_id) }
export const like = (post_id, user_id) => sb.from('likes').insert({ post_id, user_id })
export const unlike = (post_id, user_id) => sb.from('likes').delete().match({ post_id, user_id })
export async function listComments(post_id) { const { data, error } = await sb.from('comments').select('*, profiles(name)').eq('post_id', post_id).order('created_at'); if (error) throw error; return data }
export const addComment = c => sb.from('comments').insert(c).select('*, profiles(name)').single()
export const report = (post_id, user_id, reason) => sb.from('reports').insert({ post_id, user_id, reason })
export async function deletePost(p) { await sb.storage.from('media').remove(p.thumbnail_url ? [p.storage_path, p.storage_path.replace(/\.[^.]+$/, '.jpg')] : [p.storage_path]); const { error } = await sb.from('posts').delete().eq('id', p.id); if (error) throw error }
export function subscribeNew(cb) {
  const ch = sb.channel('posts-new').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, async e => { const p = await getPost(e.new.id); if (p) cb(p) }).subscribe()
  return () => sb.removeChannel(ch)
}
async function compress(file) {
  const bmp = await createImageBitmap(file), s = Math.min(1, 1920 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s)
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  const blob = await new Promise(r => c.toBlob(r, 'image/webp', 0.82))
  return blob && blob.size < file.size ? new File([blob], 'i.webp', { type: 'image/webp' }) : file
}
const thumb = file => new Promise((res, rej) => {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(file)
  v.onloadeddata = () => { v.currentTime = Math.min(0.5, v.duration / 2) }
  v.onseeked = () => { const s = Math.min(1, 640 / v.videoWidth), c = document.createElement('canvas'); c.width = v.videoWidth * s; c.height = v.videoHeight * s; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); URL.revokeObjectURL(v.src); c.toBlob(b => b ? res(b) : rej(), 'image/jpeg', 0.75) }
  v.onerror = rej
})
export async function uploadPost({ file, title, description, user, onProgress }) {
  const type = TYPES[file.type]
  if (!type) throw new Error('Tipo de archivo no permitido')
  if (file.size > LIMIT) throw new Error('El archivo supera 50 MB')
  if (type === 'image' && file.type !== 'image/gif') file = await compress(file)
  const ext = { 'image/jpeg':'jpg', 'video/quicktime':'mov' }[file.type] || file.type.split('/')[1]
  const path = `${user.id}/${crypto.randomUUID()}.${ext}`
  const { data: { session } } = await sb.auth.getSession()
  await new Promise((res, rej) => {
    const x = new XMLHttpRequest(); x.open('POST', `${URL}/storage/v1/object/media/${path}`)
    x.setRequestHeader('Authorization', 'Bearer ' + session.access_token); x.setRequestHeader('apikey', KEY)
    x.setRequestHeader('Content-Type', file.type); x.setRequestHeader('cache-control', 'max-age=31536000')
    x.upload.onprogress = e => e.lengthComputable && onProgress(Math.round(e.loaded / e.total * 100))
    x.onload = () => x.status < 300 ? res() : rej(new Error('Error al subir: ' + (JSON.parse(x.responseText || '{}').message || x.status)))
    x.onerror = () => rej(new Error('Error de red')); x.send(file)
  })
  const media_url = sb.storage.from('media').getPublicUrl(path).data.publicUrl
  let thumbnail_url = null
  if (type === 'video') { try { const tp = path.replace(/\.[^.]+$/, '.jpg'), { error: te } = await sb.storage.from('media').upload(tp, await thumb(file), { contentType: 'image/jpeg' }); if (!te) thumbnail_url = sb.storage.from('media').getPublicUrl(tp).data.publicUrl } catch { /* sin miniatura */ } }
  const { data, error } = await sb.from('posts').insert({ user_id: user.id, media_url, thumbnail_url, storage_path: path, media_type: type, title: title || null, description: description || null }).select(SEL).single()
  if (error) { await sb.storage.from('media').remove([path]); throw error }
  return data
}

export async function getProfile(id) { const { data } = await sb.from('profiles').select('*').eq('id', id).maybeSingle(); return data }
export async function saveProfile(user, name, file) {
  const patch = { name: name.trim().slice(0, 40) || null }
  if (file) {
    if (TYPES[file.type] !== 'image') throw new Error('El avatar debe ser una imagen')
    const f = file.type === 'image/gif' ? file : await compress(file), path = `${user.id}/avatar-${Date.now()}.${f.type.split('/')[1].replace('jpeg', 'jpg')}`
    const { error } = await sb.storage.from('media').upload(path, f, { contentType: f.type }); if (error) throw error
    patch.avatar_url = sb.storage.from('media').getPublicUrl(path).data.publicUrl
  }
  const { error } = await sb.from('profiles').update(patch).eq('id', user.id); if (error) throw error
  return patch
}
export const setHidden = (id, hidden = true) => sb.from('posts').update({ hidden }).eq('id', id)
export const dismissReport = id => sb.from('reports').delete().eq('id', id)
export async function listReports() { const { data } = await sb.from('reports').select('*, posts(id,title,media_url,media_type,thumbnail_url,storage_path)').order('created_at', { ascending: false }).limit(50); return data || [] }
