# Auditoría de la experiencia móvil

Tamaños: 320×568, 360×640, 390×844, 430×932 y 844×390 en horizontal.

| Pantalla | Tablero en 320 | en 360 | en 390 | en 430 | en horizontal |
|---|---|---|---|---|---|
| Partida | 252 px | 290 px | 318 px | 355 px | 154 px |
| Corregir | 268 px | 306 px | 334 px | 371 px | 125 px |
| Final de academia | 252 px, no cabe | 290 px, no cabe | 318 px | 355 px | 109 px, no cabe |

### M1. En horizontal no se puede jugar · HIGH
- **Prueba:** `img/actual-apaisado.jpg`. A 844 px de ancho aparece el menú de escritorio y el tablero baja a 125 px.
- **Archivos:** `Shell.tsx` (corte `md` solo por ancho), `Guided.tsx` y `Review.tsx` (altura calculada).
- **Impacto:** si giras el móvil, la app es inservible.
- **Solución:** distinguir por altura; tablero a la izquierda a toda altura y texto a la derecha.

### M2. Sin pruebas en teléfonos reales · HIGH
- **Prueba:** todo se ha medido en un navegador que simula un móvil.
- **Impacto:** velocidad del motor, batería, sonido y comportamiento en iPhone son desconocidos.
- **Solución:** lista de comprobación en tu móvil antes de cerrar cada fase.

### M3. La teoría empuja el tablero · MEDIUM
- **Prueba:** en los finales el tablero empieza a 444 px del borde superior.
- **Archivo:** `app/academia/page.tsx`.
- **Solución:** tablero primero y teoría debajo, o por pasos.

### M4. Botones pequeños · MEDIUM
- **Prueba:** jugadas de la partida, 36 px de alto; jugadas de la academia, 28; opciones de Ajustes, 40; «Ver todas», 20.
- **Solución:** mínimo de 44 px como regla del sistema.

### M5. La franja de análisis ocupa sitio · LOW
- **Prueba:** unos 68 px arriba en todas las pantallas mientras hay partidas en cola.
- **Solución:** línea fina de progreso, con detalle en Partidas.

**Correcto:** navegación inferior al alcance del pulgar, zonas seguras respetadas, campos de 16 px (el iPhone no amplía al escribir) y acciones bajo el tablero.
