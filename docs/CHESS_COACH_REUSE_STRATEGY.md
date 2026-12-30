# EloUp — Estrategia de reutilización

> Documento de la auditoría inicial. La arquitectura cambió después: ver [ELOUP_STATUS.md](ELOUP_STATUS.md).

## Conservar

| Componente | Motivo |
|---|---|
| `openings.py` y sus TSV | Clasificó las 224 partidas de prueba |
| `chess_utils.py`, `lib/chess.ts` | Conversión UCI/SAN pequeña y correcta |
| Inserción sin duplicados de `chesscom.py` | Verificada |
| Pool de procesos y eventos de `analyze.py` | Rápido; prioriza ritmos lentos |
| `useEngineEval.ts` | Descarta respuestas obsoletas |
| Visor: navegación, flechas, exploración, variantes | Base sólida de la interfaz |
| `EvalChart`, `EvalSparkline`, `FilterBar`, temas de tablero | Reutilizables |
| Cifrado de claves de `llm.py` | Adecuado para uso local |

## Mejorar sin sustituir

| Componente | Cambio |
|---|---|
| `chesscom.py` | Estado por mes, reintentos, PGN original, filtro de variantes |
| `engine_cache.py` | Validar FEN, recrear motor caído, guardar líneas como conjunto, versión del motor |
| `analyze.py` | Clasificación nueva; conservar análisis anteriores |
| `jobs.py` | Persistir en SQLite y reanudar; mantener SSE |
| `motif.py` | Corregir detector a detector, con posiciones de prueba |
| `llm.py` | Clase por proveedor, modelos configurables, errores saneados |
| `GameViewer.tsx`, `DrillBoard.tsx` | Extraer un tablero común y adaptable |
| `main.py` | Separar rutas al tocar cada área |

## Reemplazar, con motivo

| Componente | Motivo |
|---|---|
| Lógica de solución de `DrillBoard.tsx` | Ningún ejercicio es resoluble |
| `_fetch_lichess_batch` | Posición y formato incorrectos. Los puzzles guardados por esta vía deben descartarse o regenerarse |
| `scripts/run-api.sh` | No funciona en Windows; se añade alternativa multiplataforma |
| Next.js 14.2.5 | Vulnerabilidades críticas sin parche en la rama 14 |

## Código sin uso

`AnalyzeAllButton.tsx` (431 líneas), `top_patterns_core` y `tag_motifs` no tienen referencias. **No se eliminan sin tu aprobación**, conforme a la regla 2.

## Atribución

Mantener `LICENSE` del autor original y añadir un aviso con el origen del código, las aperturas y los puzzles.
