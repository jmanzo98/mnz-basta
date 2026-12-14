# Decisiones de diseño

Registro de decisiones tomadas ante ambigüedades. Se amplía en cada fase.

## Fase 1 — Base y `@basta/shared`

- **TypeScript 5.9 (no 7.x):** `typescript-eslint` aún no soporta TS 7. Se fija `~5.9` en el monorepo.
- **Zod 4:** esquemas con `.transform(sanitizeText)` para texto libre (apodo, chat, categorías); sin HTML ni caracteres de control.
- **`shared` se consume como TypeScript fuente** (`main: src/index.ts`). Vite/Vitest lo resuelven directamente; el servidor se empaquetará con `tsup` incluyendo `shared` (Fase 2).
- **Ubicación:** `events.ts` y `scoring.ts` viven en `packages/shared/src/`.
- **Normalización:** minúsculas, sin tildes ni diéresis (`ü→u`), `ñ` conservada como letra propia, puntuación eliminada, espacios colapsados, artículo inicial `el/la/los/las` eliminado (salvo que sea la única palabra).
- **Letra inicial:** una respuesta cuenta si empieza con la letra con o sin artículo ("El Salvador" sirve para E y para S).
- **Validación automática:** vacía → `empty`; letra incorrecta → `invalid`; muy corta (<2 letras/dígitos), repetida en varias categorías del mismo jugador o solo símbolos → `suspicious`. Las sospechosas puntúan salvo que la votación las rechace, **excepto** "solo símbolos", que nunca puntúa.
- **Votación:** el autor no vota su respuesta. Mayoría de 👎 → inválida; empate (incluido 0 votos) → decide el anfitrión; sin decisión del anfitrión, se da por válida.
- **Puntaje:**
  - Las respuestas rechazadas no cuentan como "repetidas" de otros jugadores (si A y B repiten y B es rechazada, A pasa a única/solo).
  - El bonus de "único con respuesta válida" (20) requiere al menos 2 jugadores en la ronda; con 1 jugador vale lo de única (10).
  - BASTA: +5 si todas las respuestas del que lo presionó son válidas; −10 si alguna es inválida o vacía. El total de ronda puede ser negativo.
- **Rondas vs. letras:** no se permiten más rondas que letras habilitadas (las letras no se repiten en la partida). Si se agotan las letras, la partida termina.
- **Máquina de estados:** pura, en `shared`. Se añade el evento `ABORT` (→ LOBBY) para cuando quedan <2 jugadores; `NEXT_ROUND` pasa por `COUNTDOWN`.
- **Código de sala:** 6 caracteres sin ambiguos (sin `0/O/1/I/L`).
- **Cobertura:** `types.ts` (solo tipos) e `index.ts` (re-exports) se excluyen del cálculo.

## Fases 2–6 — Servidor, cliente, calidad y despliegue

- **Servidor autoritativo:** `RoomManager` con mutex por sala, temporizadores propios y una abstracción `Emitter`; el cliente nunca decide el estado. `RoomStore` (memoria / Redis) y `Persistence` (memoria / Prisma + SQLite) son intercambiables.
- **Protocolo:**
  - `game:start` sirve también para "saltar resultados" (anfitrión en `ROUND_RESULTS`) y "revancha" (`GAME_OVER` → `LOBBY`).
  - `room:patch` solo lleva `{ players }`.
  - `vote:state` se envía ~500 ms tras entrar en `VALIDATING` (tolerancia para respuestas tardías) y el servidor reenvía `vote:state`, `round:results` y `game:over` al reconectar (`resync`).
  - Los mensajes de sistema del chat viajan como `@sys:{"k":…,"a":[…]}` y los traduce el cliente.
- **Sesiones:** un solo socket por `guestId` (el nuevo reemplaza al anterior). Un jugador desconectado conserva su asiento 60 s; si el anfitrión sale o expira, pasa al jugador más antiguo.
- **Perfil e identidad:** invitados sin cuenta, identificados por `guestId` en `localStorage`. El avatar es un id de una lista cerrada de 16 (`AvatarIdSchema`); ids inválidos o antiguos caen a `zorro` en el servidor y a uno aleatorio en el cliente.
- **Hardening:** Zod en todo evento y ruta REST, límite de tasa por socket, Helmet, CORS por lista de orígenes (`CLIENT_ORIGIN`, separados por coma), logs con pino.
- **UI:** tokens claro/oscuro, i18n es/en con prueba de paridad de claves, PWA con caché de estáticos, accesibilidad auditada con axe (WCAG AA) en ambos temas.
- **Arrastrar y soltar:** `@dnd-kit` con modificadores de eje y contenedor, overlay de arrastre y vibración táctil. Se carga de forma diferida (el editor de ajustes es un chunk aparte).
- **Pruebas:** Vitest (shared ≥ 90 % de cobertura), integración de servidor con sockets reales y Playwright (escritorio + iPhone 13 sobre Chromium). `TIMING_PRESET=e2e` acorta cuentas atrás para los tests de navegador; `pnpm test` no ejecuta Playwright (`pnpm test:e2e`).
- **Despliegue:** frontend estático en Vercel; backend en Render (Docker, plan gratuito, `render.yaml`). El plan gratuito duerme el servicio, así que el cliente muestra una pantalla de "despertando" y se recomienda un monitor externo sobre `/health`.
- **Persistencia en producción:** las salas pueden sobrevivir a reinicios con `ROOM_STORE=redis` + `REDIS_URL` (Redis gratuito). SQLite en el disco efímero de Render solo guarda perfiles y sets de categorías, que se pierden al reiniciar; el perfil principal vive también en `localStorage`.
- **Invitaciones:** quien abre un enlace de sala sin apodo ve primero una pantalla de invitación ("Unirme a la sala"), no la de inicio. El lobby ofrece QR y compartir nativo.
- **Marca y preview:** nombre "MNZ Basta"; imagen Open Graph 1200×630 en `apps/web/public/og.png`.
