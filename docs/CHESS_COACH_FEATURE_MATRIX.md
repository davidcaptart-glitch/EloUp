# EloUp — Matriz de funcionalidades

> Documento de la auditoría inicial. La arquitectura cambió después: ver [ELOUP_STATUS.md](ELOUP_STATUS.md).

Estados: **VERIFIED** (implementado y verificado) · **IMPROVE** (implementado, necesita mejora) · **PARTIAL** · **MISSING** · **BROKEN**.
Los códigos (A1, B2…) remiten a `CHESS_COACH_MASTER_AUDIT.md`. Rutas relativas a `apps/api/app/` o `apps/web/src/`.

## Plataforma

| Funcionalidad | Estado | Evidencia |
|---|---|---|
| Instalación limpia de la API | BROKEN | A1, `requirements.txt` |
| Arranque en Windows | BROKEN | `scripts/run-api.sh:16` |
| Compilación y tipos del frontend | VERIFIED | `typecheck` y `build` correctos |
| Persistencia SQLite (WAL, claves ajenas) | IMPROVE | `db.py`; migraciones ad hoc, C4 |
| Tests automatizados | MISSING | Solo 4 smoke tests en bash |
| PWA instalable | MISSING | Sin manifest ni service worker |
| Acceso desde el móvil | BROKEN | `lib/api.ts:2` apunta a `localhost` |
| Diseño adaptable | BROKEN | Tablero fijo de 480 px |
| Seguridad de la API | IMPROVE | B9, B10 |

## Mis partidas

| Funcionalidad | Estado | Evidencia |
|---|---|---|
| Importar de Chess.com | VERIFIED | 224 partidas reales, `chesscom.py` |
| Evitar duplicados | VERIFIED | Segunda pasada: 0 insertadas |
| Sincronización incremental | BROKEN | A2, pierde meses fallidos |
| Conservar PGN original | PARTIAL | C3 |
| Filtrar por color, formato y apertura | VERIFIED | `main.py:733`, `FilterBar.tsx` |
| Filtrar por resultado | PARTIAL | Existe en la API; sin control visible |
| Filtrar por fecha y rival | MISSING | — |
| Reproducir partidas | VERIFIED | `GameViewer.tsx`; en móvil no cabe |
| Reanalizar | IMPROVE | Funciona; C2, C5 |

## Laboratorio de análisis

| Funcionalidad | Estado | Evidencia |
|---|---|---|
| Análisis con Stockfish | VERIFIED | `analyze.py` |
| Caché de evaluaciones | IMPROVE | Funciona; C1 |
| Profundidad y workers configurables | VERIFIED | `player_settings` |
| Clasificación de jugadas | IMPROVE | B2, B3 |
| Mejor jugada, candidatas y variantes | VERIFIED | `/positions/evaluate` |
| Evaluar posición arbitraria | BROKEN | B8, un FEN ilegal tumba el motor |
| Gráfica de evaluación | IMPROVE | `EvalChart.tsx`; no representa mates |
| Abrir un FEN o PGN propio | MISSING | — |
| Explorar líneas | IMPROVE | Siempre corona dama |
| Detección de motivos | IMPROVE | 63 % sin etiquetar, falsos positivos |
| Jobs en segundo plano | PARTIAL | B7, no reanudables |

## Dashboard, progreso y aperturas

| Funcionalidad | Estado | Evidencia |
|---|---|---|
| Victorias, tablas y derrotas; por color y formato | VERIFIED | `main.py:815` |
| Rating y su evolución | MISSING | `WhiteElo`/`BlackElo` están en el PGN, sin extraer |
| Errores más frecuentes | IMPROVE | `main.py:421`; depende de los detectores |
| Objetivos, progreso diario, siguiente actividad | MISSING | — |
| Progreso a lo largo del tiempo | MISSING | — |
| Identificar aperturas | VERIFIED | 224 de 224 partidas, `openings.py` |
| Estadísticas por apertura | IMPROVE | Solo resultados; mínimo de 3 partidas |
| Errores por apertura | PARTIAL | Filtro de patrones |
| Árbol de variantes y repertorio | MISSING | — |

## Entrenamiento y aprendizaje

| Funcionalidad | Estado | Evidencia |
|---|---|---|
| Ejercicios de partidas propias | BROKEN | A3, B1 |
| Puzzles de Lichess | BROKEN | A3 |
| Historial de intentos | BROKEN | B6 |
| Repetición espaciada | MISSING | — |
| Amenaza, defensa, cálculo, identificar error | MISSING | — |
| Modelo de debilidades | MISSING | Solo recuento por motivo |
| Plan de entrenamiento | MISSING | — |
| Academia | MISSING | — |

## Coach IA

| Funcionalidad | Estado | Evidencia |
|---|---|---|
| Proveedores OpenAI, Anthropic, Gemini, Ollama | PARTIAL | Código presente, sin probar con claves reales; modelos fijos |
| Clave cifrada y no devuelta al navegador | IMPROVE | `llm.py`; B9. Clave maestra en `.env` local |
| Explicación basada en el motor | BROKEN | B4, B5 |
| Relato de partida | IMPROVE | C6 |
| Contexto del jugador y memoria | MISSING | Cada pregunta es independiente |
| Recomendaciones y lecciones | MISSING | — |
