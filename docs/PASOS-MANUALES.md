# Pasos manuales (solo los puede hacer el dueño de las cuentas)

El resto (código, deploys, GitHub ↔ Vercel) ya está automatizado: cada `git push` a `main`
publica la web en `https://mnz-basta.vercel.app`.

## 1. Salas que sobreviven a reinicios (Upstash Redis, gratis)

Sin esto, si Render reinicia el servidor las salas en curso se pierden.

1. Entra a <https://upstash.com> y crea cuenta (puedes usar GitHub).
2. **Create Database** → nombre `mnz-basta`, tipo **Redis**, región la más cercana a Render
   (si el servicio está en Oregon, elige US-West; en Frankfurt, EU-Central). Plan **Free**.
3. En la base creada, copia la URL que empieza por **`rediss://`** (pestaña _Details_ → _Connect_ →
   "Node" o "TCP"). Tiene la forma `rediss://default:CLAVE@host.upstash.io:6379`.
4. En <https://dashboard.render.com> → servicio `mnz-basta-server` → **Environment** → añade:
   - `ROOM_STORE` = `redis`
   - `REDIS_URL` = la URL del paso 3
5. **Save, rebuild, and deploy**. En los logs debe aparecer que usa el almacén Redis.
6. Prueba: crea una sala, en Render pulsa **Manual Deploy → Restart**, y recarga la sala: debe seguir ahí.

> No pegues la URL de Redis en el chat ni en GitHub: es una contraseña.

## 2. Dominio propio (opcional, ~10–15 €/año)

1. Compra el dominio (Vercel → _Domains_, Namecheap, Cloudflare, etc.).
2. Vercel → proyecto `mnz-basta` → **Settings → Domains → Add** → escribe el dominio y sigue las
   instrucciones DNS que indique.
3. En Render → `mnz-basta-server` → **Environment** → añade el dominio nuevo a `CLIENT_ORIGIN`
   (separado por comas, con `https://`), por ejemplo:
   `https://mnz-basta.vercel.app,https://basta-juego-eight.vercel.app,https://tudominio.com`
4. Actualiza en `apps/web/index.html` las URLs `og:url` / `og:image` al dominio nuevo y haz push.

## 3. Mantener el servidor despierto

Ya configurado con UptimeRobot sobre `https://mnz-basta-server.onrender.com/health` (cada 5 min).
Si algún día se pausa el monitor, el primer jugador verá la pantalla "Despertando el servidor…" (~30–50 s).
