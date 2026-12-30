# Propuesta de sistema de diseño

Tres conceptos con las mismas pantallas y datos reales anonimizados. Se generan con `propuestas/tex.py` (texturas) y `propuestas/m.html`, con una copia de `apps/web/public/pieces` al lado.

| | Hoy | Análisis | Corregir |
|---|---|---|---|
| Actual | ![](img/actual-hoy.jpg) | ![](img/actual-analisis.jpg) | ![](img/actual-corregir.jpg) |
| 1. Madera clásica | ![](img/concepto1-hoy.jpg) | ![](img/concepto1-analisis.jpg) | ![](img/concepto1-corregir.jpg) |
| 2. Minimalismo moderno | ![](img/concepto2-hoy.jpg) | ![](img/concepto2-analisis.jpg) | ![](img/concepto2-corregir.jpg) |
| 3. Club de ajedrez | ![](img/concepto3-hoy.jpg) | ![](img/concepto3-analisis.jpg) | ![](img/concepto3-corregir.jpg) |

| | A favor | En contra |
|---|---|---|
| 1 | Se lee como una planilla o un libro de ajedrez. Muy cálido | Tranquilo, algo antiguo. El marco resta ancho al tablero |
| 2 | El tablero más grande y la lectura más rápida | Poca personalidad: podría ser otra app |
| 3 | Reconocible al instante. La madera es la mesa donde se apoya el tablero y separa jugar de leer | Dos fondos que mantener y una textura que cargar |

## Recomendación: concepto 3, con las listas del 1

La madera aparece solo donde hay tablero o Elo, nunca detrás de un texto largo.

## Colores

| Nombre | Valor | Uso | Contraste |
|---|---|---|---|
| Fondo | #F5F1E9 | Superficie principal | |
| Suave | #E8E2D8 | Botón secundario | |
| Tinta | #171614 | Texto, botón principal, navegación | 16,05 sobre marfil |
| Secundario | #69635C | Datos y notas | 5,27 (el #77716A pedido da 4,28) |
| Nogal | #70472D | Enlaces | 7,09 |
| Roble | #B68A61 | Solo adornos: como texto da 2,74 | |
| Madera clara | #D8BD9B | Texto sobre nogal oscuro | 7,54 |
| Nogal oscuro | #422817 | Mesa del tablero | |
| Acierto / imprecisión / error / grave | #3F6B45 / #8A5A00 / #A34A12 / #9A3324 | Tipos de jugada | 5,48 / 5,26 / 5,26 / 6,49 |

El ámbar y los rojos son necesarios para distinguir los errores; se han apagado para convivir con la madera.

## Tipografía

- **Source Serif 4, 600:** marca, Elo y títulos. Sus cifras se leen bien en notación. Se descartó Young Serif porque su «1» parece una «ı».
- **Archivo:** todo lo demás. Ya está en la app.
- **Escala:** 13, 15, 17, 21, 28 y 58 px.

## Reglas

- **Espacio:** 4, 8, 12, 16, 24 y 32 px. Margen lateral de 20 px, 12 en el tablero.
- **Esquinas:** 4 px. Sin tarjetas dentro de tarjetas.
- **Separación:** líneas de 1 px. Sombra solo bajo el tablero.
- **Botones:** 48 px de alto; uno principal por pantalla.
- **Toque:** mínimo 44 px.
- **Navegación:** las cinco secciones actuales. Progreso entra en Coach, y Aperturas en Academia.
- **Movimiento:** 150 a 200 ms, solo para responder a un toque.
- **Modo oscuro:** se conserva porque ya existe. Fondo #171614 y la misma madera.
- **Tableros y piezas:** se mantienen todos; se añade un tablero de nogal, y pasa a ser el inicial solo para quien no haya elegido otro.
