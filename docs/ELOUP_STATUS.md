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

## Segunda entrega

- `lib/guide.ts` juzga cada jugada mientras se juega y da el problema sin revelar la solución. `components/Guided.tsx` lo usan los ejercicios, `/jugar/` y la academia.
- El rival juega con `UCI_LimitStrength`. Su nivel es aproximado y no equivale al Elo de Chess.com.
- `lib/quality.ts` pone nombre a cada jugada a partir del análisis guardado, sin volver a analizar. Los criterios son propios: Chess.com no publica los suyos.
- En los finales ganados solo se avisa si se pierde la victoria, porque la evaluación oscila.
- `lib/academy.ts` contiene la teoría. `tests/academy.test.ts` comprueba con el motor que las líneas son legales y correctas.
- Los tableros se generan con `scripts/boards.py` y los sonidos se sintetizan en `lib/sound.ts`.

## Tercera entrega (0.3.0)

- Tabla `lines` (versión 2 de la base de datos): partidas contra el motor y variantes propias. Se escribe en cada jugada y nunca modifica la partida original. La copia de seguridad pasa a la versión 2 y sigue leyendo las antiguas.
- Una jugada en duda (mientras se juzga o se pide rectificar) no se guarda: al volver se está justo antes de ella.
- `watchAccount` consulta Chess.com al abrir, al volver, al recuperar la conexión y cada minuto con la app a la vista. Se vincula por nombre de usuario: los datos son públicos y no hace falta contraseña.
- `lib/changelog.json` explica cada versión y se ve en `/novedades/`. Un test obliga a que coincida con `package.json`. Cada versión publicada lleva su etiqueta de git.

## Cuarta entrega (0.4.0)

- Diseño del concepto 3. Los colores son variables en `globals.css` y `Stage` coloca el tablero en todas las pantallas. Ver el [informe visual](auditoria/ELOUP_VISUAL_QA.md).
- `lib/famous.ts` añade 25 aperturas. Cada una se juega con flechas, de memoria y en una mini partida de 8 jugadas.
- `COURSE` ordena las 67 lecciones en cinco etapas. El buscador cubre todo el libro de aperturas; `spanish()` traduce solo lo que se muestra.
- `lib/rating.ts` calcula el Elo de Hoy a partir de las partidas guardadas.
- `tests/ui` recorre la app compilada en un navegador.

## Logo y reinstalación (0.7.1)

- Original en `brand/logo.png`. El dibujo simple está en `apps/web/src/lib/logo.ts` (detallado y para tamaños pequeños). `node scripts/icons.mjs` genera todos los iconos y las versiones de `brand/`.
- En Android, una app instalada solo cambia de icono si cambia la dirección del archivo: por eso se llaman `logo-*.png`. Otro cambio de logo necesita otros nombres. En iPhone hay que reinstalar.
- La copia se escribe por partes y se puede restaurar desde la pantalla de inicio. La prueba `reinstall` guarda, instala de cero y compara todos los datos.

## Séptima entrega (0.7.0): todo el historial

- `lib/queue.ts` analiza la biblioteca entera sin pedirlo: primero lo pedido a mano (`queued`), después lo demás (`new`) de la más reciente a la más antigua. Ajuste `analyzeAll` (antes `autoAnalyze`; quien tenía 0 sigue sin análisis automático).
- Solo avanza con la app abierta: un navegador no deja trabajar a una web cerrada o con la pantalla apagada. Al volver, sigue en la posición donde estaba. La pantalla solo se mantiene encendida si se pide.
- Cede el paso: mientras una pantalla usa el motor, el historial espera (`whenIdle` en `lib/engine.ts`).
- Tres fallos seguidos del motor o del almacenamiento lo paran sin marcar partidas como fallidas.
- `lib/evolution.ts`: precisión, errores graves y Elo por semanas, meses, trimestres o años, y las partidas más antiguas frente a las últimas (de 20 a 100 por lado). Lee los resúmenes de las partidas, que ahora cuentan los errores por tipo. Sin cifras para épocas con menos de 3 partidas analizadas.
- Base de datos versión 4: solo un índice nuevo.
- Medido en un PC con 3000 partidas: unos 2 segundos por partida (profundidad 12, una a la vez) y todas las pantallas abren en menos de un segundo. Unos 23 KB por partida analizada. Sin medir en un móvil.
- Límites: el diagnóstico y los conceptos del Coach usan las últimas 100 partidas; la evolución, todas. Restaurar una copia lee el archivo entero en memoria: con miles de partidas puede ser pesado en un móvil.

## Actualización automática (0.6.1)

- `lib/update.ts`: busca versiones al abrir y al volver a la app (como mucho cada 5 minutos). La nueva se descarga entera por detrás y entra sola en Hoy, Partidas, Academia, Coach o Novedades, si no hay texto a medias. En partidas, ejercicios, lecciones y Ajustes espera.
- Chrome puede ignorar para siempre `skipWaiting` si llega mientras la versión anterior sirve archivos. Por eso se espera a que la pantalla cargue y se repite.
- `pnpm test:update` publica cuatro versiones seguidas en local y comprueba cada caso.

## Sexta entrega (0.6.0): conceptos de los dos jugadores

- `lib/detect.ts` lee las líneas ya guardadas, sin volver a usar el motor. Solo pone nombre si la línea gana por esa idea o si es un hecho del tablero.
- `readGame` da, por jugada: qué hace, qué se escapó, qué permite y si el otro lo aprovechó. `components/Concepts.tsx` lo enseña en la revisión.
- Base de datos versión 3: tabla `concepts`, una copia que se puede recalcular (`DETECTOR_VERSION`). No entra en la copia de seguridad. No toca los datos anteriores.
- `tests/detect.test.ts`: 42 posiciones con la lista exacta de conceptos esperados, repetidas con los colores invertidos.
- Medido con 114 partidas reales de aficionado (9154 jugadas, profundidad 12): 116 de 772 errores graves reciben nombre. El resto no se etiqueta. Se leyó una muestra de cada concepto; tras quitar cambios a medias, peones doblados pasajeros y desviaciones por un peón, no quedaron etiquetas falsas en la muestra. No es una tasa medida sobre el total.
- Tiempo: unos 50 a 80 ms por partida en un PC. Sin medir en un móvil. El Coach lee las partidas de una en una y guarda el resultado.
- Límites: los errores del rival no se confirman con la búsqueda más profunda. No se reconocen atracción, sobrecarga, interferencia, pieza atrapada ni conceptos de estrategia.

## Quinta entrega (0.5.0): Academia

- `lib/concepts.ts` contiene 50 lecciones nuevas y `AREAS` las doce áreas. `areaOf` coloca también las 67 anteriores, sin duplicarlas.
- `components/ConceptTrainer.tsx`: leer, ver, probar otras jugadas, responder y ver los casos propios. Usa la misma `Guide` que los ejercicios.
- `LESSON_FOR` une cada tipo de error del coach con su lección.
- `tests/concepts.test.ts` comprueba con el motor las demostraciones, los errores mostrados a propósito y todas las respuestas. Las partidas históricas solo se comprueban como legales.
- No cambia la base de datos: el progreso sigue en `learned`.
- Falta: repaso espaciado de lecciones y más contenido por área.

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
- Más variantes por apertura y avisar cuando una partida propia se sale de la teoría.
- Mirar Chess.com con la app cerrada: el navegador no lo permite de forma fiable; se pone al día al abrirla.
