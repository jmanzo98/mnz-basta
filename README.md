# MNZ Basta — juego multijugador en tiempo real

Versión web del clásico **Basta / Stop / Tutti Frutti**: salas públicas y privadas, categorías configurables, sorteo de letra, botón **¡BASTA!**, validación por votación entre jugadores, puntaje y podio. Identidad visual propia, minimalista, con modo claro/oscuro, PWA e i18n (es/en).

## Requisitos

- Node.js ≥ 20 (probado con 22 y 24)
- pnpm 9 (`corepack enable` o `npm i -g pnpm@9`)
- (Opcional) Docker, Redis

## Instalación y ejecución local

```bash
pnpm install
cp .env.example .env             # opcional; hay valores por defecto
pnpm --filter @basta/server db:push   # crea la base SQLite (perfiles, sets, estadísticas)
pnpm dev                         # web en :5173 y servidor en :3001
```

| Script           | Qué hace                                             |
| ---------------- | ---------------------------------------------------- |
| `pnpm dev`       | Levanta web + servidor en paralelo                   |
| `pnpm build`     | Compila `shared`, servidor (tsup) y web (Vite)       |
| `pnpm test`      | Pruebas unitarias e integración (Vitest)             |
| `pnpm test:e2e`  | Pruebas E2E (Playwright, 3+ navegadores simultáneos) |
| `pnpm lint`      | ESLint + Prettier                                    |
| `pnpm typecheck` | `tsc` en todos los paquetes                          |

### Probar multijugador en local

1. Abre `http://localhost:5173` en **dos o tres ventanas** (una normal y otra de incógnito, o navegadores distintos: cada una genera su propio `guestId`).
2. En una crea la sala; copia el código o el enlace y únete desde las demás.
3. En red LAN: arranca con `pnpm dev -- --host` (web) y abre `http://<IP-de-tu-PC>:5173` desde otros dispositivos. Define `VITE_SERVER_URL=http://<IP-de-tu-PC>:3001` y `CLIENT_ORIGIN=http://<IP-de-tu-PC>:5173` (admite varios orígenes separados por coma).

## Variables de entorno

| Variable          | Default                  | Descripción                                           |
| ----------------- | ------------------------ | ----------------------------------------------------- |
| `PORT`            | `3001`                   | Puerto del servidor                                   |
| `CLIENT_ORIGIN`   | `http://localhost:5173`  | Orígenes permitidos por CORS/Socket.IO (coma)         |
| `LOG_LEVEL`       | `info`                   | Nivel de pino                                         |
| `ROOM_STORE`      | `memory`                 | `memory` o `redis`                                    |
| `REDIS_URL`       | `redis://localhost:6379` | Solo con `ROOM_STORE=redis`                           |
| `DATABASE_URL`    | `file:./dev.db`          | SQLite (Prisma)                                       |
| `TIMING_PRESET`   | `default`                | `e2e` acorta cuentas regresivas (solo pruebas)        |
| `VITE_SERVER_URL` | `http://localhost:3001`  | URL del servidor para el cliente (en tiempo de build) |

## Arquitectura

```mermaid
flowchart LR
  subgraph Browser["Navegador (React + Zustand)"]
    UI[Pantallas] --> Store[Store] --> SC[Cliente Socket.IO tipado]
    UI --> HTTP[fetch /api]
  end
  subgraph Server["Servidor Node (Express + Socket.IO)"]
    SL[Capa de sockets<br/>Zod + rate limit + acks] --> RM[RoomManager<br/>máquina de estados + timers]
    API[Rutas HTTP /api, /health] --> RM
    RM --> RS[(RoomStore<br/>memoria | Redis)]
    RM --> PS[(Persistence<br/>SQLite + Prisma)]
    API --> PS
  end
  Shared[[packages/shared<br/>tipos · Zod · eventos · puntaje]]
  SC <-->|WebSocket| SL
  HTTP --> API
  Shared -.-> Browser
  Shared -.-> Server
```

- **Servidor autoritativo:** temporizadores, letra, fase y puntaje viven en el servidor; el cliente solo envía intenciones.
- **Máquina de estados:** `LOBBY → COUNTDOWN → LETTER_DRAW → PLAYING → STOP_GRACE → VALIDATING → ROUND_RESULTS → (COUNTDOWN | GAME_OVER)`, definida como funciones puras en `packages/shared`.
- **Anti-trampa:** validación Zod de cada payload, rate limiting por socket, respuestas ajenas ocultas hasta la validación, tolerancia de 500 ms tras el cierre, texto saneado, Helmet y CORS.
- **Reconexión:** la sesión está ligada al `guestId`; hay 60 s para recuperar lugar y respuestas.
- Más detalle de decisiones en [DECISIONS.md](DECISIONS.md).

## Docker

```bash
docker compose up --build                       # web :8080, servidor :3001
docker compose --profile redis up --build       # con Redis (ROOM_STORE=redis)
```

## Despliegue

Socket.IO necesita un servidor con **WebSockets persistentes** (no funciones serverless efímeras).

- **Backend → Render / Railway / Fly.io:** usa `apps/server/Dockerfile` (contexto = raíz del repo). Variables: `CLIENT_ORIGIN=https://tu-front`, `DATABASE_URL=file:/data/basta.db` con un volumen persistente en `/data`, y `ROOM_STORE=redis` + `REDIS_URL` si quieres que las salas sobrevivan a reinicios. Mantén **una sola instancia** (los temporizadores viven en el proceso).
- **Frontend → Vercel / Netlify:** raíz `apps/web`, comando `pnpm --filter @basta/web build`, directorio de salida `apps/web/dist`, variable `VITE_SERVER_URL=https://tu-backend`. Añade la regla SPA (todas las rutas → `index.html`). O usa `apps/web/Dockerfile` (nginx).

## Estructura

```
apps/web        React + Vite + Tailwind + Zustand + Framer Motion (PWA)
apps/server     Express + Socket.IO + Prisma/SQLite (+ Redis opcional)
packages/shared tipos, esquemas Zod, eventos, normalización y puntaje (cobertura ≥ 90 %)
e2e             Playwright (POM, axe, 3 contextos, reconexión, móvil)
```
