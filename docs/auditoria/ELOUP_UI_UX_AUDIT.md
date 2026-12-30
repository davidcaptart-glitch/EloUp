# Auditoría de interfaz y experiencia

Método: 11 pantallas renderizadas en 5 tamaños y en modo claro y oscuro (medidas el 30 de diciembre, justo antes de 0.3.0). Se midieron desborde, tamaño de los botones, contraste, tipografía y posición del tablero.

**Lo que ya está bien:** ningún desborde horizontal, un solo título por pantalla, contraste correcto en los textos y ningún error de consola.

### U1. Identidad genérica · MEDIUM
- **Prueba:** `img/actual-hoy.jpg`. La clase `panel` aparece 36 veces; las listas usan icono en cuadradito, título y detalle; el color principal es un azul de aplicación de oficina.
- **Archivos:** `globals.css`, `app/page.tsx`, `app/academia/page.tsx`, `app/coach/page.tsx`.
- **Impacto:** nada dice «ajedrez» hasta que aparece un tablero.
- **Solución:** nueva identidad y listas con líneas finas en vez de tarjetas.

### U2. El tablero no manda · MEDIUM
- **Prueba:** en 390 px mide 318 px (81 %) en la partida. Los márgenes, el marco y la barra de evaluación se llevan el resto.
- **Archivos:** `Board.tsx`, `Review.tsx`, `Guided.tsx`.
- **Solución:** tablero casi de lado a lado y evaluación fuera de su ancho.

### U3. Marcas de jugada poco legibles · MEDIUM
- **Prueba:** 59 marcas a 8 px, con contraste entre 3,38 y 4,44 (mínimo 4,5).
- **Archivos:** `Quality.tsx`, `lib/quality.ts`, `Review.tsx`.
- **Solución:** colores más profundos y marca solo en las jugadas destacables.

### U4. Aperturas medio en inglés · MEDIUM
- **Prueba:** «Defensa Siciliana: Closed», «Horwitz Defense».
- **Archivos:** `lib/openings.ts`, `scripts/assets.mjs`.
- **Solución:** traducir los nombres frecuentes y mostrar la familia en español para el resto.

### U5. Jerarquía plana · MEDIUM
- **Prueba:** `text-sm` (14 px) aparece 113 veces; títulos, datos y notas se parecen demasiado.
- **Solución:** escala tipográfica del informe de diseño.

### U6. La partida es larga · LOW
- **Prueba:** 2,5 pantallas y 5 paneles apilados.
- **Solución:** tablero y nota fijos arriba; gráfico, jugadas y variantes en pestañas.

### P1. Falta el Elo · IMPROVEMENT OPPORTUNITY
- **Prueba:** `whiteElo` y `blackElo` se guardan en cada partida y no hay ninguna pantalla con tu evolución.
- **Solución:** Elo y gráfico por ritmo de juego en Hoy, calculados con esos datos.

## Espacio por espacio

| Espacio | Hoy | Rediseño |
|---|---|---|
| Hoy | Lista de tareas y partidas | Elo, evolución, un entrenamiento principal, partida a medias y últimas partidas |
| Partidas | Lista clara, filtros completos | Mismas funciones, lista con cambio de Elo y resultado como en una planilla |
| Análisis | Completo pero largo | Tablero protagonista, nota debajo y pestañas |
| Entrenar | Temas y repaso | Plan diario con progreso visible |
| Coach | Textos largos en tarjetas | Un problema cada vez, con una posición tuya y su ejercicio |
| Progreso | No existe | Elo, precisión, errores por partida y puntos débiles en el tiempo |
| Academia | Lista por fases | Añadir nivel y progreso por parte |
| Aperturas | Solo en la academia | Tu repertorio, resultados y dónde te sales de la teoría |
