import { useEffect, useRef, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Heart, MessageCircle, Download, Flag, Trash2, Upload, Sun, Moon, LogIn, LogOut, X, Link2, ArrowUp, Volume2, VolumeX, EyeOff, User, Shield, Layers } from 'lucide-react'
import * as api from './lib/api'

const ago = d => { const s = (Date.now() - new Date(d)) / 1000; return s < 60 ? 'ahora' : s < 3600 ? `${~~(s / 60)} min` : s < 86400 ? `${~~(s / 3600)} h` : `${~~(s / 86400)} d` }
const btn = 'inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm transition hover:bg-black/10 dark:hover:bg-white/10'
const input = 'w-full rounded-xl border border-black/10 dark:border-white/15 bg-transparent px-3 py-2 text-sm placeholder:text-gray-500'

function Modal({ onClose, title, children }) {
  useEffect(() => { const k = e => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [onClose])
  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center bg-black/70 p-0 sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div role="dialog" aria-label={title} onClick={e => e.stopPropagation()} initial={{ y: 40 }} animate={{ y: 0 }} className="w-full max-w-md rounded-t-3xl sm:rounded-xl bg-white dark:bg-[#15151f] p-5 max-h-[92vh] overflow-auto">
        <div className="flex items-center justify-between mb-3"><h2 className="font-bold text-lg">{title}</h2><button aria-label="Cerrar" onClick={onClose} className={btn}><X size={18} /></button></div>
        {children}
      </motion.div>
    </motion.div>
  )
}

function AuthModal({ onClose }) {
  const [email, setEmail] = useState(''), [msg, setMsg] = useState('')
  const send = async e => { e.preventDefault(); const { error } = await api.signInEmail(email); setMsg(error ? error.message : 'Revisa tu correo: te enviamos un enlace mágico.') }
  return (
    <Modal onClose={onClose} title="Entrar a MemeSwipe">
      <button onClick={api.signInGoogle} className="grad w-full rounded-xl py-2.5 font-semibold text-white">Continuar con Google</button>
      <p className="my-3 text-center text-xs text-gray-500">o con tu correo</p>
      <form onSubmit={send} className="space-y-2">
        <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@correo.com" aria-label="Correo" className={input} />
        <button className="w-full rounded-xl border border-black/10 dark:border-white/20 py-2.5 font-semibold">Enviar enlace mágico</button>
      </form>
      {msg && <p className="mt-3 text-sm" role="status">{msg}</p>}
    </Modal>
  )
}

function UploadModal({ user, onClose, onDone, initial }) {
  const [file, setFile] = useState(null), [prev, setPrev] = useState(''), [title, setTitle] = useState(''), [desc, setDesc] = useState('')
  const [pct, setPct] = useState(0), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const pick = f => {
    if (!f) return
    if (!api.TYPES[f.type]) return setErr('Formato no permitido (JPG, PNG, WEBP, GIF, MP4, WEBM, MOV)')
    if (f.size > api.LIMIT) return setErr('El archivo supera 50 MB')
    setErr(''); setFile(f); setPrev(URL.createObjectURL(f))
  }
  useEffect(() => { initial && pick(initial) }, []) // eslint-disable-line
  const go = async () => {
    setBusy(true); setErr('')
    try { onDone(await api.uploadPost({ file, title, description: desc, user, onProgress: setPct })); onClose() }
    catch (e) { setErr(e.message); setBusy(false) }
  }
  return (
    <Modal onClose={onClose} title="Nueva publicación">
      <label onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); pick(e.dataTransfer.files[0]) }} className="block cursor-pointer rounded-2xl border-2 border-dashed border-gray-400/50 p-4 text-center text-sm">
        {prev ? (file.type.startsWith('video') ? <video src={prev} className="max-h-64 mx-auto rounded-xl" controls muted /> : <img src={prev} alt="Vista previa" className="max-h-64 mx-auto rounded-xl" />)
          : <span className="text-gray-500"><Upload className="mx-auto mb-2" />Arrastra un archivo o toca para elegir (máx. 50 MB)</span>}
        <input type="file" hidden accept={Object.keys(api.TYPES).join(',')} onChange={e => pick(e.target.files[0])} />
      </label>
      <input value={title} maxLength={120} onChange={e => setTitle(e.target.value)} placeholder="Título (opcional)" aria-label="Título" className={input + ' mt-3'} />
      <textarea value={desc} maxLength={1000} onChange={e => setDesc(e.target.value)} placeholder="Descripción (opcional)" aria-label="Descripción" rows={2} className={input + ' mt-2'} />
      {busy && <div className="mt-3 h-2 rounded-full bg-gray-500/30 overflow-hidden" role="progressbar" aria-valuenow={pct}><div className="grad h-full" style={{ width: pct + '%' }} /></div>}
      {err && <p className="mt-2 text-sm text-red-500" role="alert">{err}</p>}
      <button disabled={!file || busy} onClick={go} className="grad mt-4 w-full rounded-xl py-2.5 font-semibold text-white disabled:opacity-50">{busy ? `Subiendo ${pct}%` : 'Publicar'}</button>
    </Modal>
  )
}

function ProfileModal({ user, me, onClose, onSaved, onMine }) {
  const [name, setName] = useState(me?.name || ''), [file, setFile] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const src = file ? URL.createObjectURL(file) : me?.avatar_url
  const save = async () => { setBusy(true); setErr(''); try { onSaved({ ...me, ...(await api.saveProfile(user, name, file)) }); onClose() } catch (e) { setErr(e.message); setBusy(false) } }
  return (
    <Modal onClose={onClose} title="Mi perfil">
      <label className="flex cursor-pointer items-center gap-3">
        {src ? <img src={src} alt="Tu foto" className="h-16 w-16 rounded-full object-cover" /> : <div className="grad h-16 w-16 rounded-full" />}
        <span className="text-sm text-red-500">Cambiar foto</span>
        <input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files[0] || null)} />
      </label>
      <input value={name} maxLength={40} onChange={e => setName(e.target.value)} placeholder="Tu nombre" aria-label="Nombre" className={input + ' mt-3'} />
      {err && <p className="mt-2 text-sm text-red-500" role="alert">{err}</p>}
      <button disabled={busy} onClick={save} className="grad mt-4 w-full rounded-xl py-2.5 font-semibold text-white disabled:opacity-50">{busy ? 'Guardando…' : 'Guardar'}</button>
      <button onClick={onMine} className="mt-2 w-full rounded-xl border border-black/10 dark:border-white/20 py-2.5 text-sm">Ver mis publicaciones</button>
    </Modal>
  )
}

function AdminModal({ onClose }) {
  const [rows, setRows] = useState(null)
  useEffect(() => { api.listReports().then(setRows) }, [])
  const act = async (r, kind) => {
    if (kind === 'hide') await api.setHidden(r.post_id)
    if (kind === 'del') { if (!confirm('¿Eliminar la publicación definitivamente?')) return; await api.deletePost(r.posts) } else await api.dismissReport(r.id)
    setRows(l => l.filter(x => kind === 'del' ? x.post_id !== r.post_id : x.id !== r.id))
  }
  return (
    <Modal onClose={onClose} title="Reportes pendientes">
      {rows === null ? <div className="h-16 rounded bg-gray-500/20 animate-pulse" /> : rows.length === 0 ? <p className="text-sm text-gray-500">No hay reportes pendientes.</p> : rows.map(r => (
        <div key={r.id} className="mb-3 flex gap-3 rounded-xl border border-black/10 dark:border-white/10 p-2">
          <img src={r.posts?.thumbnail_url || r.posts?.media_url} alt="" className="h-16 w-16 rounded-lg object-cover bg-black" />
          <div className="flex-1 text-sm"><p className="font-semibold break-words">{r.posts?.title || 'Sin título'}</p><p className="text-xs text-gray-500">{r.reason}</p>
            <div className="mt-1 flex flex-wrap gap-2 text-xs"><button className="text-amber-500" onClick={() => act(r, 'hide')}>Ocultar</button><button className="text-red-500" onClick={() => act(r, 'del')}>Eliminar</button><button className="text-gray-500" onClick={() => act(r, 'ok')}>Descartar</button></div></div>
        </div>))}
    </Modal>
  )
}

function Swipe({ posts, liked, onLike, gate, onNear, onClose }) {
  const [i, setI] = useState(0), p = posts[i]
  const go = d => { const n = Math.max(0, Math.min(posts.length - 1, i + d)); setI(n); if (n >= posts.length - 3) onNear() }
  useEffect(() => { const k = e => e.key === 'ArrowRight' ? go(1) : e.key === 'ArrowLeft' ? go(-1) : e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k) })
  if (!p) return null
  const on = liked.has(p.id)
  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black text-white">
      <div className="flex items-center justify-between p-3"><span className="text-sm">{i + 1}/{posts.length} · desliza a la derecha</span><button aria-label="Salir del modo swipe" onClick={onClose} className={btn}><X size={20} /></button></div>
      <AnimatePresence mode="wait">
        <motion.div key={p.id} drag="x" dragSnapToOrigin onDragEnd={(_, { offset }) => offset.x > 90 ? go(1) : offset.x < -90 && go(-1)} initial={{ opacity: 0, x: -60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 60 }} className="flex min-h-0 flex-1 items-center justify-center">
          {p.media_type === 'video' ? <video src={p.media_url} poster={p.thumbnail_url || undefined} autoPlay loop muted playsInline controls className="max-h-full max-w-full" /> : <img src={p.media_url} alt={p.title || 'Meme'} draggable={false} className="max-h-full max-w-full object-contain" />}
        </motion.div>
      </AnimatePresence>
      <div className="flex items-center gap-2 p-3">
        <button aria-label="Anterior" onClick={() => go(-1)} className={btn}>←</button>
        <p className="flex-1 truncate text-sm font-semibold">{p.title}</p>
        <button aria-pressed={on} aria-label="Me gusta" onClick={() => gate(() => onLike(p))} className={btn + (on ? ' text-red-500' : '')}><Heart size={20} fill={on ? 'currentColor' : 'none'} />{p.likes?.[0]?.count ?? 0}</button>
        <button aria-label="Siguiente" onClick={() => go(1)} className={btn}>→</button>
      </div>
    </div>
  )
}

function Comments({ post, user, gate }) {
  const [list, setList] = useState(null), [text, setText] = useState(''), [reply, setReply] = useState(null)
  useEffect(() => { api.listComments(post.id).then(setList).catch(() => setList([])) }, [post.id])
  const send = async () => {
    if (!text.trim()) return
    const { data, error } = await api.addComment({ post_id: post.id, user_id: user.id, parent_id: reply, body: text.trim() })
    if (!error) { setList(l => [...l, data]); setText(''); setReply(null) }
  }
  const tree = pid => (list || []).filter(c => (c.parent_id ?? null) === pid).map(c => (
    <div key={c.id} className="mt-2 pl-3 border-l border-gray-500/30 text-sm">
      <b>{c.profiles?.name}</b> <span className="text-gray-500 text-xs">{ago(c.created_at)}</span>
      <p className="break-words">{c.body}</p>
      <button className="text-xs text-red-500" onClick={() => gate(() => setReply(c.id))}>Responder</button>
      {tree(c.id)}
    </div>))
  return (
    <div className="px-4 pb-4">
      {list === null ? <div className="h-8 rounded bg-gray-500/20 animate-pulse" /> : list.length === 0 ? <p className="text-sm text-gray-500">Aún no hay comentarios.</p> : tree(null)}
      <div className="mt-3 flex gap-2">
        <input value={text} maxLength={1000} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && gate(send)} placeholder={reply ? 'Escribe tu respuesta…' : 'Añade un comentario…'} aria-label="Comentario" className={input} />
        <button onClick={() => gate(send)} className="grad rounded-xl px-4 text-sm font-semibold text-white">Enviar</button>
      </div>
      {reply && <button className="mt-1 text-xs text-gray-500" onClick={() => setReply(null)}>Cancelar respuesta</button>}
    </div>
  )
}

function Card({ p, user, gate, admin, liked, onLike, onUser, onDel, onHide }) {
  const v = useRef(), [open, setOpen] = useState(false), [muted, setMuted] = useState(true), [msg, setMsg] = useState('')
  useEffect(() => {
    if (!v.current) return
    const o = new IntersectionObserver(([e]) => e.isIntersecting ? v.current.play().catch(() => {}) : v.current.pause(), { threshold: 0.6 })
    o.observe(v.current); return () => o.disconnect()
  }, [])
  const flash = t => { setMsg(t); setTimeout(() => setMsg(''), 2000) }
  const share = async () => { await navigator.clipboard.writeText(`${location.origin}/?post=${p.id}`); flash('Enlace copiado') }
  const rep = () => gate(async () => { const { error } = await api.report(p.id, user.id, 'contenido inapropiado'); flash(error ? 'Ya reportaste esta publicación' : 'Gracias, lo revisaremos') })
  const name = p.profiles?.name || 'Anónimo'
  return (
    <motion.article initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="rounded-xl overflow-hidden bg-white dark:bg-white/5 shadow-sm border border-black/5 dark:border-white/10">
      <header className="flex items-center gap-2 p-3">
        {p.profiles?.avatar_url ? <img src={p.profiles.avatar_url} alt="" className="h-8 w-8 rounded-full" /> : <div className="grad h-8 w-8 rounded-full" />}
        <button onClick={() => onUser(p.user_id, name)} className="font-semibold text-sm hover:underline">{name}</button>
        <span className="text-xs text-gray-500">{ago(p.created_at)}</span>
        {(user?.id === p.user_id || admin) && <button aria-label="Borrar publicación" onClick={() => confirm('¿Borrar esta publicación?') && onDel(p)} className={btn + ' ml-auto'}><Trash2 size={16} /></button>}{admin && <button aria-label="Ocultar publicación" onClick={() => onHide(p)} className={btn + (user?.id === p.user_id ? '' : ' ml-auto')}><EyeOff size={16} /></button>}
      </header>
      {(p.title || p.description) && <div className="px-4 pb-2">{p.title && <h3 className="font-bold">{p.title}</h3>}{p.description && <p className="text-sm text-gray-500 break-words">{p.description}</p>}</div>}
      <div className="relative bg-black">
        {p.media_type === 'video'
          ? <><video ref={v} poster={p.thumbnail_url || undefined} src={p.media_url + '#t=0.1'} muted={muted} loop playsInline preload="metadata" className="w-full max-h-[75vh] object-contain" />
              <button aria-label={muted ? 'Activar sonido' : 'Silenciar'} onClick={() => setMuted(m => !m)} className="absolute bottom-2 right-2 rounded-full bg-black/60 p-2 text-white">{muted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button></>
          : <img src={p.media_url} alt={p.title || 'Imagen publicada por ' + name} loading="lazy" className="w-full max-h-[75vh] object-contain" />}
      </div>
      <div className="flex items-center gap-1 p-2">
        <motion.button whileTap={{ scale: 1.3 }} aria-pressed={liked} aria-label="Me gusta" onClick={() => gate(() => onLike(p))} className={btn + (liked ? ' text-red-500' : '')}><Heart size={18} fill={liked ? 'currentColor' : 'none'} />{p.likes?.[0]?.count ?? 0}</motion.button>
        <button aria-label="Comentarios" onClick={() => setOpen(o => !o)} className={btn}><MessageCircle size={18} />{p.comments?.[0]?.count ?? 0}</button>
        <button aria-label="Copiar enlace" onClick={share} className={btn}><Link2 size={18} /></button>
        <a aria-label="Descargar original" href={p.media_url} download target="_blank" rel="noreferrer" className={btn}><Download size={18} /></a>
        <button aria-label="Reportar" onClick={rep} className={btn + ' ml-auto'}><Flag size={16} /></button>
      </div>
      {msg && <p className="px-4 pb-2 text-xs text-red-500" role="status">{msg}</p>}
      {open && <Comments post={p} user={user} gate={gate} />}
    </motion.article>
  )
}

function Feed({ user, gate, profile, onUser, injected, admin, swipe, onExit }) {
  const [posts, setPosts] = useState([]), [liked, setLiked] = useState(new Set()), [loading, setLoading] = useState(true), [end, setEnd] = useState(false), [err, setErr] = useState(''), [fresh, setFresh] = useState([])
  const cursor = useRef(null), busy = useRef(false), sentinel = useRef(), gen = useRef(0)
  const add = useCallback((d, replace, more) => {
    setPosts(p => replace ? d : [...p, ...d.filter(x => !p.some(y => y.id === x.id))])
    if (more) cursor.current = more.at(-1)?.created_at ?? cursor.current
    setEnd(more.length < api.PAGE)
    api.myLikes(d.map(x => x.id), user?.id).then(ids => setLiked(s => new Set([...s, ...ids])))
  }, [user?.id])
  const load = useCallback(async replace => {
    if (busy.current) return; busy.current = true; const g = gen.current; setLoading(true); setErr('')
    try {
      const d = await api.listPosts(replace ? null : cursor.current, profile)
      if (g !== gen.current) return
      if (replace) {
        const id = !profile && new URLSearchParams(location.search).get('post'), sp = id && await api.getPost(id)
        add(sp ? [sp, ...d.filter(x => x.id !== sp.id)] : d, true, d)
      } else add(d, false, d)
    } catch { setErr('No se pudo cargar el feed. Revisa tu conexión.') }
    busy.current = false; setLoading(false)
  }, [profile, add])
  useEffect(() => { gen.current++; busy.current = false; cursor.current = null; setEnd(false); setFresh([]); load(true) }, [profile, user?.id]) // eslint-disable-line
  useEffect(() => { if (injected) setPosts(p => [injected, ...p.filter(x => x.id !== injected.id)]) }, [injected])
  useEffect(() => api.subscribeNew(p => { if (p.user_id !== user?.id && (!profile || p.user_id === profile)) setFresh(f => f.some(x => x.id === p.id) ? f : [p, ...f]) }), [user?.id, profile])
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => e.isIntersecting && !end && !loading && load(false), { rootMargin: '600px' })
    sentinel.current && o.observe(sentinel.current); return () => o.disconnect()
  }, [end, loading, load, swipe])
  const toggle = async p => {
    const was = liked.has(p.id)
    setLiked(s => { const n = new Set(s); was ? n.delete(p.id) : n.add(p.id); return n })
    setPosts(l => l.map(x => x.id === p.id ? { ...x, likes: [{ count: (x.likes?.[0]?.count ?? 0) + (was ? -1 : 1) }] } : x))
    await (was ? api.unlike : api.like)(p.id, user.id)
  }
  const del = async p => { try { await api.deletePost(p); setPosts(l => l.filter(x => x.id !== p.id)) } catch { setErr('No se pudo borrar') } }
  const hide = async p => { await api.setHidden(p.id); setPosts(l => l.filter(x => x.id !== p.id)) }
  const showFresh = () => { setPosts(p => [...fresh, ...p]); setFresh([]); scrollTo({ top: 0, behavior: 'smooth' }) }
  return (
    <div className="space-y-5">
      <AnimatePresence>{fresh.length > 0 && (
        <motion.button initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} onClick={showFresh} className="grad fixed top-16 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white shadow-lg">
          <ArrowUp size={16} />Nueva publicación{fresh.length > 1 ? ` (${fresh.length})` : ''}
        </motion.button>)}</AnimatePresence>
      {swipe ? <Swipe posts={posts} liked={liked} onLike={toggle} gate={gate} onNear={() => !end && !loading && load(false)} onClose={onExit} /> : posts.map(p => <Card key={p.id} p={p} user={user} gate={gate} admin={admin} liked={liked.has(p.id)} onLike={toggle} onUser={onUser} onDel={del} onHide={hide} />)}
      {loading && [0, 1].map(i => <div key={i} className="h-80 rounded-xl bg-gray-500/15 animate-pulse" />)}
      {!loading && !err && posts.length === 0 && <p className="py-20 text-center text-gray-500">Todavía no hay publicaciones. ¡Sé el primero en subir una!</p>}
      {err && <p className="text-center text-red-500" role="alert">{err} <button className="underline" onClick={() => load(posts.length === 0)}>Reintentar</button></p>}
      {!swipe && <div ref={sentinel} className="h-10 text-center text-xs text-gray-500">{end && posts.length > 0 && 'Has llegado al final'}</div>}
    </div>
  )
}

export default function App() {
  const [user, setUser] = useState(null), [dark, setDark] = useState(true), [auth, setAuth] = useState(false), [up, setUp] = useState(false)
  const [profile, setProfile] = useState(null), [pname, setPname] = useState(''), [injected, setInjected] = useState(null)
  const [dropFile, setDropFile] = useState(null), [over, setOver] = useState(false), [me, setMe] = useState(null), [swipe, setSwipe] = useState(false), [pm, setPm] = useState(false), [am, setAm] = useState(false)
  useEffect(() => api.onAuth(u => { setUser(u); if (u) setAuth(false) }), [])
  useEffect(() => { setMe(null); user && api.getProfile(user.id).then(setMe) }, [user?.id])
  useEffect(() => { document.documentElement.classList.toggle('dark', dark) }, [dark])
  const gate = fn => user ? fn() : setAuth(true)
  useEffect(() => {
    const files = e => [...(e.dataTransfer?.types || [])].includes('Files')
    const dover = e => { if (files(e)) { e.preventDefault(); setOver(true) } }
    const leave = e => { if (!e.relatedTarget) setOver(false) }
    const drop = e => { if (!files(e)) return; e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f && !up) gate(() => { setDropFile(f); setUp(true) }) }
    const paste = e => { const f = e.clipboardData?.files?.[0]; if (f && !up && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) gate(() => { setDropFile(f); setUp(true) }) }
    addEventListener('dragover', dover); addEventListener('dragleave', leave); addEventListener('drop', drop); addEventListener('paste', paste)
    return () => { removeEventListener('dragover', dover); removeEventListener('dragleave', leave); removeEventListener('drop', drop); removeEventListener('paste', paste) }
  }, [user, up]) // eslint-disable-line
  return (
    <div className="bg-app min-h-screen text-gray-900 dark:text-gray-100">
      <header className="sticky top-0 z-30 backdrop-blur bg-white/70 dark:bg-black/50 border-b border-black/5 dark:border-white/10">
        <div className="mx-auto flex max-w-md items-center gap-1 px-3 py-2">
          <button onClick={() => setProfile(null)} className="text-lg font-semibold tracking-tight">MemeSwipe</button>
          <button aria-label="Modo swipe" onClick={() => setSwipe(s => !s)} className={btn + ' ml-auto'}><Layers size={18} /></button>{me?.is_admin && <button aria-label="Panel admin" onClick={() => setAm(true)} className={btn}><Shield size={18} /></button>}{user && <button aria-label="Mi perfil" onClick={() => setPm(true)} className={btn}><User size={18} /></button>}<button aria-label="Cambiar tema" onClick={() => setDark(d => !d)} className={btn}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
          <button onClick={() => gate(() => { setDropFile(null); setUp(true) })} className="grad inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-white"><Upload size={16} />Subir</button>
          {user ? <button aria-label="Cerrar sesión" onClick={api.signOut} className={btn}><LogOut size={18} /></button> : <button aria-label="Entrar" onClick={() => setAuth(true)} className={btn}><LogIn size={18} /></button>}
        </div>
      </header>
      <main className="mx-auto max-w-md p-3 pb-24">
        {profile && <div className="mb-4 flex items-center justify-between"><h1 className="font-bold">Publicaciones de {pname}</h1><button className={btn} onClick={() => setProfile(null)}><X size={16} />Ver todo</button></div>}
        <Feed user={user} gate={gate} profile={profile} injected={injected} admin={!!me?.is_admin} swipe={swipe} onExit={() => setSwipe(false)} onUser={(id, n) => { setProfile(id); setPname(n); scrollTo(0, 0) }} />
      </main>
      {over && <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-black/70 text-lg text-white">Suelta la imagen o el video para subirlo</div>}
      <AnimatePresence>
        {auth && <AuthModal onClose={() => setAuth(false)} />}
        {pm && user && <ProfileModal user={user} me={me} onClose={() => setPm(false)} onSaved={setMe} onMine={() => { setProfile(user.id); setPname(me?.name || 'ti'); setPm(false); setSwipe(false) }} />}
        {am && <AdminModal onClose={() => setAm(false)} />}
        {up && user && <UploadModal user={user} initial={dropFile} onClose={() => setUp(false)} onDone={setInjected} />}
      </AnimatePresence>
    </div>
  )
}
