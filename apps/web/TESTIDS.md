# data-testid (apps/web)

Convención: kebab-case. Las claves con `<…>` se componen con ids reales (`<pid>` = id de jugador del servidor, `<cid>` = id de categoría, p. ej. `animal`, `custom-ab12cd`).
Cada pantalla de sala cuelga de un contenedor `phase-<FASE>` (`phase-LOBBY`, `phase-COUNTDOWN`, `phase-LETTER_DRAW`, `phase-PLAYING`, `phase-STOP_GRACE`, `phase-VALIDATING`, `phase-ROUND_RESULTS`, `phase-GAME_OVER`) con atributo `data-phase`: úsalo para esperar el cambio de fase.

## Global

`logo-link`, `lang-toggle`, `sound-toggle` (`aria-pressed` = silenciado), `theme-toggle`, `connection-banner`, `toast-info|success|error`, `modal-close`.

## Inicio (`/`)

`home-nickname`, `avatar-random`, `avatar-grid`, `avatar-option-<id>` (zorro, gato, panda, rana, buho, conejo, oso, pinguino, mapache, pulpo, dinosaurio, unicornio, perro, tortuga, robot, fantasmita; `role=radio`, `aria-checked`), `create-room`, `quick-play`, `join-code`, `join-submit`, `rooms-filter`, `rooms-list`, `rooms-empty`, `room-row-<CODE>`, `room-join-<CODE>`.

## Crear sala (`/create`)

`create-back`, `create-submit`, `settings-form`, `settings-preview`, `settings-errors`.
Secciones (plegables, cerradas salvo General): `section-<general|categories|letters|time|scoring>` y su botón `section-<…>-toggle`.

- General: `settings-name`, `settings-visibility-public|private`, `settings-use-password`, `settings-password`, `settings-max-players`, `settings-max-spectators`, `settings-profanity`.
- Categorías: `cat-count`, `cat-random`, `cat-selected-list`, `cat-selected-<cid>`, `cat-drag-<cid>`, `cat-remove-<cid>`, `cat-toggle-<cid>` (banco), `cat-search`, `cat-custom-input`, `cat-custom-add`, `set-name`, `set-save`, `set-load-<nombre>`, `set-delete-<nombre>`, `cat-sets`.
- Letras: `letters-preset-all`, `letters-preset-easy`, `letter-<A..Z|Ñ>` (`aria-pressed`).
- Tiempo: `settings-unlimited`, `settings-round-seconds`, `settings-vote-seconds`, `settings-end-rounds`, `settings-end-points`, `settings-rounds`, `settings-target-points`.
- Puntaje: `scoring-unique`, `scoring-duplicate`, `scoring-solo-enabled`, `scoring-solo`, `scoring-stop-bonus-enabled`, `scoring-stop-bonus`, `scoring-stop-penalty-enabled`, `scoring-stop-penalty`.

## Entrada a sala protegida

`room-password`, `room-password-submit`, `room-password-cancel`, `room-loading`.

## Sala de espera

`room-name`, `room-code` (texto = código de 6 caracteres), `copy-link`, `lobby-settings` (solo anfitrión → modal `settings-modal` con `settings-save`), `player-list`, `player-<pid>` (`data-ready`), `player-name`, `host-transfer-<pid>`, `host-kick-<pid>`, `spectators`, `lobby-summary`, `lobby-ready` (`aria-pressed`), `lobby-start` (habilitado con ≥2 jugadores `ready`; **el anfitrión también debe marcarse listo**), `lobby-leave`, `lobby-spectating`.
Chat: `chat-panel` (escritorio), `chat-open` + `chat-drawer` (móvil), `chat-log`, `chat-message`, `chat-system`, `chat-input`, `chat-send`.

## Cuenta atrás / sorteo

`countdown-round`, `countdown-number`, `draw-box`, `draw-letter` (`data-spinning="true|false"`; al terminar contiene la letra).

## Juego

`game-round`, `game-letter` (texto = letra), `game-timer` (`data-tone=accent|warning|danger`) y `game-timer-value`, `game-announce`, `game-grace`, `game-spectating`, `game-answers`, `game-answer-<cid>` (input), `game-check-<cid>` (`data-state=empty|ok|wrong`), `rival-list`, `rival-<pid>`, `rival-count-<pid>` ("n/total"), `game-progress`, `game-stop` (deshabilitado hasta llenar todas).

## Validación

`validation-loading`, `vote-timer`/`vote-timer-value`, `vote-pending`, `vote-carousel-nav`, `vote-prev`, `vote-next` (solo móvil <1024 px: una categoría a la vez; en escritorio se ven todas), `vote-category-<cid>`, `vote-entry-<pid>-<cid>` (`data-outcome`), `vote-answer-<pid>-<cid>`, `vote-up-<pid>-<cid>` / `vote-down-<pid>-<cid>` (`aria-pressed`), `vote-up-count-<pid>-<cid>` / `vote-down-count-<pid>-<cid>`, `chip-repeated-<pid>-<cid>`, `chip-suspicious-<pid>-<cid>`, `chip-invalid-<pid>-<cid>`, `override-<pid>-<cid>`, `override-valid-<pid>-<cid>`, `override-invalid-<pid>-<cid>`.
No hay botones de voto en la propia respuesta, ni en respuestas vacías o `invalid`.

## Resultados

`results-loading`, `results-countdown`, `results-next` (solo anfitrión; emite `game:start` para saltar), `results-table`, `result-row-<pid>`, `cell-<pid>-<cid>` (`data-outcome=solo|unique|duplicate|invalid|empty`), `round-points-<pid>`, `total-<pid>` (`data-final` = acumulado final).

## Fin de partida

`gameover-loading`, `podium`, `podium-<rank>-<pid>`, `podium-score-<pid>`, `ranking-rest`, `game-stats`, `stat-best`, `stat-unique`, `stat-stops`, `gameover-rematch` (solo habilitado para el anfitrión; emite `game:start`), `gameover-leave`.

## Reacciones

`reaction-<emoji>` (👏 😂 😮 🔥 👍 👎 ❤️ 🤔; visibles en validación, resultados y fin), `floating-reactions`.
