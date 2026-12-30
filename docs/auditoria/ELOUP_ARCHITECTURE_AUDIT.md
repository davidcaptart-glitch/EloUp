# Auditoría de arquitectura

```
Chess.com ──> sync.ts ──> IndexedDB (Dexie) ──> pantallas React
                              ^      |
            análisis guardado |      v partidas en cola
                           queue.ts ──> Stockfish (Web Worker)
```

| Pieza | Archivos | Estado |
|---|---|---|
| Sincronización | `lib/sync.ts`, `lib/syncStore.ts` | Reintentos, meses pendientes, consulta cada minuto con la app visible |
| Análisis | `lib/engine.ts`, `lib/analyze.ts`, `lib/queue.ts` | Fuera del hilo de la interfaz; se pausa y se retoma |
| Entrenador | `lib/coach.ts`, `lib/tactics.ts`, `lib/lessons.ts` | Reglas basadas en líneas del motor |
| Entrenamiento | `lib/exercises.ts`, `lib/guide.ts` | Repaso espaciado y corrección en vivo |
| Teoría | `lib/academy.ts` | Líneas comprobadas con el motor en los tests |
| Partidas propias | `lib/lines.ts` | Nuevo en 0.3.0 |
| Sin conexión | `scripts/service-worker.mjs` | 169 archivos, 4,1 MB |

**Base de datos:** `games`, `analyses` (con historial), `archives`, `exercises`, `attempts`, `evals`, `lines` y `settings`. Los cambios de esquema se añaden como versiones y no borran nada.

## Hallazgos

### A1. Hoy y Coach cargan muchos datos de golpe · MEDIUM
- **Prueba:** `useReviewed` en `components/hooks.ts` lee hasta 100 análisis completos y repite la consulta cuando cambia una partida.
- **Impacto:** posible lentitud en móviles modestos. No está medido.
- **Solución:** medir en un móvil real y, si pesa, guardar un resumen por partida.

### A2. Peso inicial · LOW
- **Prueba:** 241 KB de JavaScript comprimido en la primera pantalla.
- **Impacto:** solo en la primera visita; después sale del dispositivo.
- **Solución:** no añadir librerías de componentes ni de gráficos en el rediseño.

### A3. Colores fuera del sistema · LOW
- **Prueba:** 13 colores escritos a mano en `src`, además de los de tableros y tipos de jugada.
- **Solución:** pasarlos a variables al implantar el sistema de diseño.

## Qué no debe tocar el rediseño

`lib/engine.ts`, `analyze.ts`, `sync.ts`, `exercises.ts`, `guide.ts`, `coach.ts` y el esquema de datos. El rediseño vive en `app/`, `components/` y `globals.css`.
