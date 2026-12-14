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
