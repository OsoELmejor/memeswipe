# MemeSwipe — guía rápida

## 1. Supabase
1. En supabase.com crea un proyecto nuevo.
2. SQL Editor → pega todo `supabase/schema.sql` → Run (crea tablas, RLS, bucket `media` de 50 MB con MIME permitidos, límite de 10 subidas/hora y Realtime).
3. Authentication → Providers: Email ya viene activo (magic link). Para Google: crea credenciales OAuth en Google Cloud y pega Client ID/Secret en Providers → Google.
4. Authentication → URL Configuration: pon como Site URL tu URL de Vercel (y `http://localhost:5173` en Redirect URLs).
5. Project Settings → API: copia la URL y la clave `anon public`.

## 2. Local
```
cp .env.example .env     # pega tus dos valores
npm install
npm run dev              # http://localhost:5173
```

## 3. Vercel
1. Sube la carpeta a un repo de GitHub.
2. vercel.com → Add New → Project → importa el repo (Vite se detecta solo).
3. Environment Variables: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
4. Deploy. Esa URL pública es la que compartes con tus amigos; añádela en Supabase (paso 1.4).

## Admin
Regístrate y luego en SQL Editor: `update profiles set is_admin=true where id='TU-UUID';` (tu UUID está en Authentication → Users). Un admin puede ocultar (`update posts set hidden=true ...`) o borrar cualquier publicación; los reportes están en la tabla `reports`.

## Si ya ejecutaste el SQL antes
Ejecuta solo esta línea para habilitar el panel de admin:
`create policy "reports admin delete" on reports for delete to authenticated using (is_admin());`

## Mejoras futuras recomendadas
- Notificaciones (likes y respuestas) y etiquetas/categorías para los memes.
- Marca de agua opcional al descargar y compresión de video en el servidor (Edge Function).
- Moderación automática de imágenes (API de detección de contenido) antes de publicar.
- Feed "Popular hoy" ordenado por likes y búsqueda por título.
- Rutas propias (/post/:id, /u/:usuario) con React Router y metadatos Open Graph para compartir.
- PWA instalable y límite de subidas también por IP (Edge Function).
