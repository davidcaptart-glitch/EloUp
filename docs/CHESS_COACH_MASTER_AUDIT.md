# EloUp — Auditoría maestra

> Documento de la auditoría inicial. La arquitectura cambió después: ver [ELOUP_STATUS.md](ELOUP_STATUS.md).

Fecha: 2026-12-30 · Base: `PrestonYadegar/chess-coach` @ `948f9aa` · Producto: **EloUp**, PWA

## Conclusión

La base merece la pena y conviene evolucionarla, no reescribirla. La sincronización, la biblioteca de partidas, el visor y el análisis con Stockfish funcionan. No está lista para usarse: una instalación limpia no arranca, los ejercicios no se pueden resolver, la sincronización puede perder partidas en silencio y parte de la clasificación de errores es incorrecta. No hay tests ni soporte PWA.

## Cómo se ha verificado

Se leyó el código propio del backend y las rutas principales del frontend. Además se ejecutó, sin modificar el código:

| Prueba | Resultado |
|---|---|
| Instalación según `requirements.txt` | **Falla**: `ModuleNotFoundError: cryptography` |
| `pnpm dev:api` en Windows | **Falla**: busca `.venv/bin/uvicorn` |
| `pnpm install`, `typecheck`, `build` (Node 26) | Correctos |
| Sincronización real, 3 meses de un perfil público | 224 partidas; la segunda pasada inserta 0 |
| Sincronización con un mes fallido (simulado) | **Pierde 110 de 224 partidas** y no las recupera |
| Análisis real, Stockfish 19 | 69 jugadas a profundidad 14 en 13,5 s; repetido desde caché en 0,3 s |
| Job de 12 partidas, profundidad 10, 4 workers | 1.174 jugadas en 8,5 s, 0 errores |
| Matar el servidor durante un job | El job desaparece; quedan procesos Python y Stockfish vivos |
| Cola de ejercicios real | **0 de 90** puzzles Lichess bien planteados; **0 de 29** propios resolubles |
| Interfaz a 375 px y 1024 px | El tablero se corta en móvil; desborda a 1024 px |
| `pnpm audit` / `pip-audit` | 45 avisos web (4 críticos) / 14 en Starlette |

No verificado: respuestas de proveedores LLM reales (no se usó ninguna clave), importación del volcado completo de Lichess, historiales de miles de partidas, y uso en un teléfono físico. `JobStatusWidget`, `FilterBar`, `BestGames` y `EvalChart` se revisaron solo parcialmente.

## 1. Estructura

```
apps/api/app/   FastAPI, 28 endpoints, SQLite sin ORM
apps/api/data/  Libro de aperturas (TSV)
apps/web/src/   Next.js 14 App Router, React 18, Tailwind 3
scripts/        Arranque y 4 smoke tests en bash
```

| Módulo | Función |
|---|---|
| `main.py` (1.285 líneas) | Endpoints, y también lógica de estadísticas y patrones |
| `chesscom.py` | Archivos mensuales, PGN, inserción |
| `analyze.py`, `engine_cache.py` | Análisis por jugada, pool de procesos, caché por FEN |
| `jobs.py` | Jobs en un hilo, estado en memoria, eventos SSE |
| `motif.py` | 13 detectores y 2 categorías de último recurso |
| `services.py` | Selección de ejercicios, puzzles de Lichess, intentos |
| `llm.py` | Cuatro proveedores, prompts, cifrado de la clave |

## 2. Fallos confirmados

### Críticos

**A1. La API no arranca tras una instalación limpia.** `llm.py:15` importa `cryptography`, ausente de `requirements.txt`. También falta `zstandard`, necesaria para importar el volcado de Lichess (`import_puzzles.py:41`).

**A2. La sincronización pierde partidas.** Si falla un mes, `chesscom.py:235-242` continúa, pero `:256-260` avanza `last_synced_at` igualmente. La siguiente pasada descarta los meses anteriores (`:156-167`). Solo `?full=1` los recupera, y la interfaz no lo ofrece.

**A3. Ningún ejercicio funciona.**
- *Partidas propias:* la API envía la solución en SAN (`main.py:651`, p. ej. `Ng6`) y `DrillBoard.tsx:155-158` la compara con coordenadas (`g5g6`).
- *Lichess por API:* `services.py:180` reconstruye la posición una jugada antes. Además, `DrillBoard.tsx:121-141` supone que la primera jugada es del rival, formato del CSV y no de la API. Ambos orígenes comparten tabla sin distinguirse.
- *Orientación:* `DrillBoard.tsx:225` usa el turno del FEN inicial, que en formato CSV es el del rival.

**A4. Vulnerabilidades críticas en Next 14.2.5.** Una permite ejecución remota de código sin autenticar **en servidores Windows**, la plataforma de este proyecto. Los parches empiezan en 15.5.24 y 15.5.28; no hay para la rama 14.

### Altos

**B1. "Tus errores" incluye los del rival.** `services.py:275-289` no filtra por color. En la muestra, 105 de 180 posiciones eran errores del rival.

**B2. Clasificación errónea con mates** (`analyze.py:167-172`).
- Pasar de una evaluación normal a mate a favor cuenta como error grave. En datos reales, 10 "blunders" eran exactamente la mejor jugada del motor; sumando errores e imprecisiones, 38 de 393.
- Pasar de tener mate en 1 a recibir mate en 1 se clasifica como "good": ambos valores se guardan como `None` y se comparan iguales.

**B3. Umbrales en centipeones fijos** (`constants.py:18-20`). Caer de +12 a +9 cuenta como blunder. En la muestra, 17 de 113 dejaban al jugador con +7 o más.

**B4. El LLM recibe el signo invertido.** `main.py:1078` cambia el signo de un valor que ya estaba en perspectiva de las blancas. Al regalar un alfil, el valor real era −730 y se enviaba +730. Contradice la regla de que Stockfish es la autoridad.

**B5. El chat puede responder sin líneas del motor.** `DrillBoard.tsx:239-242` solo las pide si está activo "Show top lines".

**B6. Los intentos no se registran bien.** Los fallos no se guardan (`DrillBoard.tsx:158-162`) y los ejercicios propios reciben 404 (`main.py:686-690`), error que el cliente ignora. No hay base para repetición espaciada.

**B7. Los jobs no sobreviven a un reinicio** (`jobs.py:99`). Las partidas terminadas se conservan, pero nada reanuda el resto. Los workers huérfanos siguen consumiendo.

**B8. Un FEN ilegal inutiliza el motor.** `engine_cache.py:134` acepta posiciones sin reyes; Stockfish muere y el singleton nunca se recrea. Afecta a toda evaluación no cacheada hasta reiniciar.

**B9. Se puede filtrar la clave de Gemini.** Va en la URL (`llm.py:541`, `:705`) y el error devuelto al navegador incluye la URL (`main.py:1106`, `:1268`).

**B10. API abierta a cualquier web.** CORS `*` sin autenticación (`main.py:91-96`): una página ajena abierta en el navegador puede leer datos, cambiar ajustes o gastar crédito del LLM.

### Medios

- **C1. Caché inconsistente.** Al mezclar profundidades, los rangos 1 y 2 pueden ser la misma jugada (reproducido con `f1b5`). La clave no incluye versión del motor.
- **C2. Se borra el historial.** `analyze.py:214` elimina el análisis anterior. No se guarda profundidad, versión ni fecha. La caché sí evita sustituir valores profundos por otros peores.
- **C3. PGN no original.** `chesscom.py:79` guarda una versión reescrita. Conserva cabeceras y relojes, pero no el texto exacto.
- **C4. Migración destructiva.** `db.py:42-45` borra `analyses` si faltan columnas.
- **C5. Espera de 5 minutos.** `main.py:374-377` espera a un job que quizá no incluya la partida, haya fallado o se haya cancelado.
- **C6. Relato con datos cruzados.** `llm.py:647` etiqueta como de las blancas las cifras del jugador, aunque lleve negras; `main.py:1238-1246` mezcla motivos de ambos bandos. No caduca al reanalizar.
- **C7. "Mejores partidas" vacío con mayúsculas.** `main.py:1115` no normaliza el nombre: 0 resultados frente a 3.
- **C8. Mate no expuesto.** La evaluación queda a `null` y la barra se muestra igualada.
- **C9. Variantes sin filtrar.** No se comprueba si la partida es Chess960 u otra variante.
- **C10. Stockfish instalado con winget no se detecta.** El ejecutable tiene otro nombre y solo se busca `stockfish` en el PATH (`engine_cache.py:19`).

## 3. Calidad de los detectores

En la muestra, 117 de 185 errores propios (63 %) quedaron sin motivo. Problemas observados en código:

- `discovered_attack` marca que la jugada **creó** un ataque descubierto, normalmente algo bueno.
- `hanging_piece` solo mira la pieza movida o una captura gratuita omitida; no detecta otra pieza que quedó sin defensa.
- `fork_missed` y `overloaded_piece` no comprueban que se gane material.
- `pawn_structure` se activa con jugadas que no son de peón.
- `endgame_technique` exige finales solo de peones.

El prompt del LLM presenta estos indicios como "hechos verificados" (`llm.py:139`). Deben tratarse como hipótesis hasta validarlos.

## 4. Funcionalidad ausente

Dashboard con rating, perfil de aprendizaje, modelo de debilidades, plan de entrenamiento, repetición espaciada, Academia, repertorio y árbol de aperturas, progreso longitudinal, coach con memoria y contexto del jugador, tests y PWA. Detalle en `CHESS_COACH_FEATURE_MATRIX.md`.

## 5. Interfaz y PWA

- Sin manifest, service worker ni iconos.
- Tablero fijo de 480 px (`GameViewer.tsx:589`, `DrillBoard.tsx:338`).
- En móvil, el chat aparece antes que el tablero y el widget de análisis tapa contenido.
- `api.ts:2` apunta a `localhost:8000`: en un teléfono, eso es el propio teléfono.
- Sin navegación común, sin flechas de teclado y con accesibilidad mínima.

## 6. Dependencias y licencias

| Componente | Licencia | Implicación |
|---|---|---|
| Repositorio base | MIT | Mantener `LICENSE` y su aviso |
| `chess` / `python-chess` | **GPL-3.0+** | Sin efecto en uso personal. Distribuir el backend exigiría GPL compatible |
| Stockfish | GPL-3.0 | Proceso separado; distribuirlo tiene obligaciones propias |
| `chess.js` | BSD-2-Clause | Compatible |
| `react-chessboard`, `next`, `react-markdown` | MIT | Compatible |
| Aperturas y puzzles de Lichess | CC0 según Lichess | El repositorio no incluye el aviso de origen; confirmar y añadirlo |

El modelo Anthropic fijado, `claude-haiku-4-5-20251001`, sigue activo pero es heredado, y su fecha mínima de retirada ya ha pasado. Los modelos deben ser configurables.

## 7. Rendimiento

El análisis es adecuado para uso personal: unas 12 partidas en 8,5 s a profundidad 10 en este PC (12 hilos). La base ocupó 1,6 MB con 114 partidas y 12 analizadas. `list_player_games`, `stats` y `patterns` cargan todas las partidas en cada visita; conviene medirlo con miles antes de optimizar.
