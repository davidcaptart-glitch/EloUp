# EloUp — Deuda técnica

> Documento de la auditoría inicial. La arquitectura cambió después: ver [ELOUP_STATUS.md](ELOUP_STATUS.md).

Prioridad: **P0** bloquea el uso o arriesga datos · **P1** da resultados incorrectos · **P2** mantenimiento.
Los detalles y la evidencia de cada código están en `CHESS_COACH_MASTER_AUDIT.md`.

| ID | Prioridad | Problema | Fase |
|---|---|---|---|
| A1 | P0 | Dependencias no declaradas; arranque imposible | 1 |
| A2 | P0 | Pérdida silenciosa de partidas | 1 |
| A4 | P0 | Next.js con ejecución remota en Windows | 1 |
| B8 | P0 | Un FEN ilegal inutiliza el motor | 1 |
| B9, B10 | P0 | Clave expuesta en errores; API abierta a cualquier web | 1 |
| C4 | P0 | Migración que borra análisis | 1 |
| A3, B1, B6 | P1 | Ejercicios no resolubles, del rival y sin registro | 1 (reparación), 3 (rediseño) |
| B2, B3, C8 | P1 | Clasificación y mates | 1 |
| B4, B5 | P1 | Contexto erróneo para el LLM | 1 (signo), 4 |
| B7, C5 | P1 | Jobs no recuperables y esperas | 1 |
| C1, C2, C3 | P1 | Caché mixta, historial borrado, PGN reescrito | 1 |
| C9, C10 | P1 | Variantes y detección de Stockfish | 1 |
| Detectores | P1 | Falsos positivos y 63 % sin motivo | 2 |
| C6 | P1 | Relato con datos cruzados | 4 |
| C7 | P2 | Mayúsculas en "mejores partidas" | 1 |
| T1 | P0 | Sin tests ni integración continua | 1 |
| T2 | P2 | `main.py` mezcla rutas y lógica | Gradual |
| T3 | P2 | Clasificación de resultados y pérdida media duplicadas en cliente y servidor | 2 |
| T4 | P2 | Valores por defecto contradictorios de profundidad y lote (`db.py:105-140`, `main.py:43`) | 1 |
| T5 | P2 | Eventos de job acumulados en memoria sin límite | 1 |
| T6 | P2 | `on_event` de FastAPI obsoleto; Starlette con 14 avisos | 1 |
| T7 | P2 | Filtro de puzzles por texto y orden aleatorio completo; lento con el volcado entero | 3 |
| T8 | P2 | Código sin uso | Pendiente de aprobación |

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Recalcular clasificaciones cambia tus estadísticas | Guardar versión del algoritmo; reclasificar desde la caché sin repetir el motor |
| Chess.com limita o cambia su API | Peticiones en serie, reintentos con espera, estado por mes |
| Diagnósticos falsos por detectores débiles | Validar con posiciones etiquetadas y mostrar confianza |
| Actualizar Next.js rompe pantallas | Cambio aislado, con pruebas de interfaz antes y después |
| PC apagado | Interfaz y ejercicios sin conexión; avisar con claridad |
| Licencia GPL si se distribuye | Revisarla antes de cualquier versión pública |
