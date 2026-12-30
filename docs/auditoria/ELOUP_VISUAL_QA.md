# Informe visual final, versión 0.4.0

Concepto aprobado: 3 (nogal, marfil y negro) con las listas de líneas del concepto 1.

| Pantalla | Antes | Después |
| --- | --- | --- |
| Hoy | ![](img/actual-hoy.jpg) | ![](img/nuevo-hoy.jpg) |
| Análisis | ![](img/actual-analisis.jpg) | ![](img/nuevo-analisis.jpg) |
| Corregir | ![](img/actual-corregir.jpg) | ![](img/nuevo-corregir.jpg) |
| Horizontal | ![](img/actual-apaisado.jpg) | ![](img/nuevo-apaisado.jpg) |

## Qué se comprueba

`pnpm --filter @eloup/web test:ui` abre la app compilada en un navegador real, con partidas de ejemplo:

- 13 pantallas en 320, 360, 390, 430, horizontal (844×390) y escritorio, y a 390 en oscuro.
- Nada se sale por el lado, un solo título por pantalla, botones de 44 px y contraste mínimo de 4,5 (3 en texto grande).
- El tablero cabe entero: ocupa al menos el 90 % del ancho a 390 y el 70 % del alto en horizontal.
- Descarga y análisis, mini partida completa, rectificar un fallo y buscar una apertura.

Resultado: sin problemas. Los 54 tests de lógica también pasan.

## Componentes

- Nuevos: `Stage` (tablero sobre madera y texto al lado o debajo) y `MiniBoard`.
- Rediseñados: `Shell`, `Board`, `Review`, `Guided`, `OpeningTrainer`, `MoveControls`, `EnginePanel`, `EvalGraph`, `Quality`, `SyncButton` y todas las páginas.
- Sin cambios: motor, sincronización, clasificación de errores y base de datos.
- Dependencia nueva solo para pruebas: `playwright-core` (Apache-2.0).

## Pendiente

- Probar en un Android y un iPhone reales: medidas hechas con un navegador de escritorio que simula el móvil.
- `test:ui` se ejecuta a mano. No está en GitHub Actions.
- Algunos nombres raros de variantes del libro siguen en inglés.
