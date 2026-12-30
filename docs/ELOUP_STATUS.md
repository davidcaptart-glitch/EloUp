# EloUp: estado y decisiones

## Decisión: todo en el dispositivo

La auditoría proponía mantener la API de Python en un PC y entrar desde el móvil por Tailscale. Se cambió por una PWA autónoma porque:

- Chess.com y Lichess permiten llamadas directas desde el navegador.
- Stockfish Lite ocupa unos 2 MB y analiza bien en un hilo.
- El coach funciona con reglas, sin claves ni proveedores de IA.

Consecuencias: los datos no se sincronizan entre dispositivos (hay copia exportable) y el análisis solo avanza con la app abierta. Esta decisión sustituye a D1, D2 y D3 de `CHESS_COACH_ARCHITECTURE.md`.

## Reglas que se mantienen

- El motor es la única fuente de evaluaciones y variantes.
- La jugada preferida del motor nunca es un error.
- La gravedad depende de las opciones de ganar perdidas: 5, 10 y 15 puntos.
- Los errores propios se confirman con una búsqueda más profunda.
- Una táctica solo se nombra si la línea del motor gana material o da mate. Si no, se usa una etiqueta general.
- El PGN recibido no se modifica y los análisis antiguos no se borran.

## Problemas de la auditoría resueltos

Meses perdidos al sincronizar (A2), ejercicios irresolubles (A3), versión vulnerable de Next (A4), errores del rival en mis ejercicios (B1), mates y umbrales (B2, B3), intentos fallidos sin registrar (B6), cola perdida al reiniciar (B7), posiciones ilegales (B8), claves y CORS (B9, B10), historial (C2), PGN original (C3), mates ocultos (C8) y variantes (C9). El resto pertenecía a la API retirada.

## Qué no se ha llevado a la app nueva

- Chat y narrativa con IA, y sus ajustes de proveedor.
- Lista de «mejores partidas».
- Importación del volcado completo de problemas de Lichess (ahora se piden por tema).

Siguen en el historial de git y, la parte de servidor, en `apps/api`.

## Pendiente

- Medir velocidad y batería en móviles reales, y probar en iPhone.
- Fase 2: afinar detectores (piezas sobrecargadas, jugadas intermedias, estructura de peones).
- Academia y laboratorio de aperturas.
