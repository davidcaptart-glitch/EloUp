# EloUp — Arquitectura

> Documento de la auditoría inicial. La arquitectura cambió después: ver [ELOUP_STATUS.md](ELOUP_STATUS.md).

## Actual

```
Navegador ──► Next.js :3000 ──► FastAPI :8000 ──► SQLite
     └──────── fetch directo ───────►│ ├──► Chess.com / Lichess / LLM
                                     └──► procesos Stockfish
```

El navegador y el servidor web llaman a la API con la misma dirección, `localhost:8000`. Solo funciona en el PC donde se ejecuta.

## Objetivo: PWA con el motor en casa

```
Móvil / PC ──HTTPS──► Next.js (PWA) ──/api──► FastAPI (127.0.0.1)
   │                                            ├── SQLite
   └── service worker:                          ├── Stockfish (cola persistente)
       interfaz y partidas vistas               └── proveedores LLM
```

### D1. Un solo origen
El navegador solo habla con Next.js, que reenvía `/api/*` a FastAPI. FastAPI escucha únicamente en `127.0.0.1`. Elimina CORS abierto, permite usar el móvil y es requisito práctico de la PWA. Hay que verificar que los flujos SSE pasen sin almacenarse en búfer.

### D2. Stockfish y datos en tu PC
Alojar todo en la nube obligaría a cambiar SQLite, el sistema de jobs y la autenticación ahora. Coste asumido: el PC debe estar encendido para sincronizar, analizar o usar el coach.

### D3. Acceso móvil con HTTPS privado
Instalar una PWA y usar service workers exige HTTPS fuera de `localhost`. Se propone Tailscale Serve, ya que Tailscale está instalado en este PC: publica la app solo para tus dispositivos. No debe exponerse a internet, porque no hay inicio de sesión.

### D4. Sin conexión, alcance limitado

| Disponible sin conexión | Requiere conexión |
|---|---|
| Interfaz y partidas ya abiertas | Sincronizar y analizar |
| Ejercicios descargados (Fase 3) | Coach IA |
| Cola de intentos pendientes (Fase 3) | Ajustes |

Nunca se guardan en caché claves ni ajustes del LLM.

## Capas del backend

| Capa | Responsabilidad |
|---|---|
| `api/` | Rutas por área y validación |
| `domain/` | Clasificación, motivos, debilidades, planes. Sin SQL ni HTTP |
| `repositories/` | Único lugar con SQL; facilita PostgreSQL en el futuro |
| `integrations/` | Chess.com, Lichess, Stockfish, LLM |
| `jobs/` | Cola persistente y recuperación |

`main.py` se divide de forma gradual, al tocar cada área. No habrá una reescritura previa.

## Modelo de datos

Se conservan `players`, `games`, `engine_lines`, `puzzles` y `puzzle_attempts`.

| Entidad pedida | Implementación | Fase |
|---|---|---|
| PlayerProfile, ChessAccount | Extender `players` | 1–2 |
| ChessGame | `games` + PGN original, ratings, variante | 1 |
| GameAnalysis | Nueva `analysis_runs`: motor, versión, profundidad, fecha, vigente | 1 |
| MoveAnalysis | `analyses` + `run_id`, mate, evaluación previa, probabilidad de victoria | 1 |
| Estado de sincronización | Nueva `sync_archives`: estado e intentos por mes | 1 |
| Jobs | Nuevas `jobs` y `job_items` | 1 |
| MistakePattern, PlayerWeakness | Nuevas | 2 |
| TrainingExercise, ExerciseAttempt, TrainingSession | Nuevas; migrar `puzzles` y sus intentos | 3 |
| LearningPlan, Objective, Progress | Nuevas | 3 |
| CoachConversation | Nueva | 4 |
| AcademyLesson, OpeningRepertoire | Nuevas | 5 |

Migraciones numeradas y no destructivas, con copia de seguridad previa de la base.

## Reglas de evaluación

1. Stockfish evalúa; el código clasifica; el LLM explica.
2. Todo valor se guarda en perspectiva de las blancas y se convierte en un único punto.
3. Mate y centipeones son campos distintos; nunca se deduce uno de la ausencia del otro.
4. Una jugada igual a la mejor del motor nunca es un error.
5. La gravedad se mide por pérdida de probabilidad de victoria, no por centipeones absolutos.
6. El contexto del LLM lo construye el servidor a partir de datos guardados, no el navegador.
7. Las jugadas que cite el LLM se validan contra las líneas suministradas antes de mostrarlas.
