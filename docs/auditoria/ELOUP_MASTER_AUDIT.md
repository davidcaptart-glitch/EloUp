# EloUp: auditoría general

30 de diciembre de 2026, sobre la versión 0.3.0. Resume los demás informes de esta carpeta.

## Conclusión

La base técnica es sólida y no hay que rehacerla. El problema es de producto: la app parece un panel genérico, el tablero no manda en la pantalla y falta lo que un jugador mira primero, su Elo. No hay hallazgos críticos.

## Qué es EloUp hoy

| Aspecto | Realidad comprobada |
|---|---|
| Tecnología | Next.js 16.5.3 exportado a archivos estáticos, React 19.3, TypeScript 5.9, Tailwind 3.4. No es React Native ni Expo: es una PWA instalable |
| Servidor | Ninguno. `apps/api` (Python) es código heredado sin uso |
| Datos | IndexedDB en el dispositivo, con Dexie |
| Cuenta | Sin registro. Se vincula el nombre público de Chess.com |
| Motor | Stockfish 19 Lite en un hilo aparte |
| Coach | Por reglas, sin IA, por decisión tuya |
| Tests | 48, todos pasan. No hay pruebas de interfaz en el repositorio |

## Hallazgos por gravedad

| Id | Gravedad | Hallazgo | Informe |
|---|---|---|---|
| M1 | HIGH | Con el móvil en horizontal el tablero queda en 125 a 183 px | Móvil |
| T1 | HIGH | Ninguna prueba automática de interfaz: el rediseño podría romper pantallas sin aviso | Deuda |
| T2 | HIGH | Los datos viven en un solo dispositivo y la copia es manual | Deuda |
| M2 | HIGH | Sin probar en móviles reales, sobre todo iPhone | Móvil |
| U1 | MEDIUM | Identidad genérica: azul, tarjetas blancas repetidas, iconos en cuadraditos | UI/UX |
| U2 | MEDIUM | El tablero ocupa el 81 % del ancho | UI/UX |
| M3 | MEDIUM | En los finales de la academia el tablero no cabe en pantallas pequeñas | Móvil |
| M4 | MEDIUM | Botones de menos de 44 px | Móvil |
| U3 | MEDIUM | Marcas de jugada a 8 px y con contraste bajo | UI/UX |
| U4 | MEDIUM | Nombres de apertura medio en inglés | UI/UX |
| A1 | MEDIUM | Hoy y Coach cargan hasta 100 análisis completos | Arquitectura |
| T3 | LOW | Sin ESLint; `apps/api` sin mantenimiento | Deuda |
| P1 | IMPROVEMENT OPPORTUNITY | Elo y su evolución: los datos ya están guardados y no se muestran | UI/UX |
| P2 | IMPROVEMENT OPPORTUNITY | Pantalla de progreso y laboratorio de aperturas | Hoja de ruta |

## Dos avisos sobre el encargo

1. **«Your personal AI Chess Coach» no sería cierto hoy.** El coach funciona con reglas. Propongo «Tu entrenador personal de ajedrez» hasta que haya IA.
2. **El gris #77716A no llega al contraste mínimo** sobre marfil (4,28 de 4,5). Propongo #69635C (5,27), casi indistinguible.
