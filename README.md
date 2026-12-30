<img src="apps/web/public/icons/logo-192.png" width="96" alt="">

# EloUp

Tu entrenador de ajedrez, basado en tus propias partidas.

**[Instalar en el móvil](https://davidcaptart-glitch.github.io/EloUp/)** · [Abrir la app](https://davidcaptart-glitch.github.io/EloUp/app/)

EloUp descarga tus partidas públicas de Chess.com, las analiza con Stockfish en tu propio dispositivo, detecta los errores que más repites y los convierte en ejercicios. Es una PWA: se instala desde el navegador, funciona sin conexión y no tiene servidor ni cuentas.

<p>
  <img src="landing/hoy.jpg" width="24%" alt="Plan de hoy">
  <img src="landing/coach.jpg" width="24%" alt="Coach">
  <img src="landing/partida.jpg" width="24%" alt="Revisión de partida">
  <img src="landing/ejercicio.jpg" width="24%" alt="Ejercicio">
</p>

## Qué hace

- **Partidas:** sincroniza Chess.com mes a mes, reintenta los meses que fallan, importa PGN y filtra por rival, fecha, resultado, color, ritmo y apertura.
- **Análisis:** Stockfish 19 Lite en el navegador, en segundo plano y reanudable. Los análisis anteriores se conservan.
- **Tipos de jugada:** de brillante a error grave, tuyas y del rival, con recuento y explicación.
- **Coach:** reglas, no IA. Clasifica cada error según las opciones de ganar que cuesta y lo explica con las líneas del motor.
- **Todo tu historial:** analiza sola todas tus partidas mientras la app está abierta y enseña tu evolución por épocas.
- **Conceptos:** reconoce ataques dobles, clavadas, desviaciones, mates con nombre y más en las jugadas de los dos jugadores, solo cuando se pueden demostrar.
- **Entrenar:** tus errores como ejercicios con repaso espaciado, más problemas de Lichess. Si fallas, te explica por qué, te deja rectificar y puedes seguir la partida hasta el final contra el motor.
- **Academia:** doce áreas y 117 lecciones, de las reglas a las partidas históricas, con 37 aperturas explicadas. Cada idea se ve jugada a jugada, se prueba con «¿y si…?» y se practica. Cada apertura se juega con ayuda, de memoria y en una mini partida, y hay un buscador con más de 3000 variantes. Stockfish comprueba todas las líneas en los tests.
- **Tablero:** cinco acabados, seis juegos de piezas y sonido.
- **Todo se guarda:** las partidas contra el motor continúan donde las dejaste y tus variantes quedan junto a cada partida.
- **Cuenta vinculada:** con la app abierta, tus partidas nuevas de Chess.com entran y se analizan solas.
- **Análisis libre:** carga cualquier FEN o PGN y analízalo.

Los datos viven solo en el dispositivo. Guarda una copia desde Ajustes; al reinstalar o cambiar de móvil, restáurala desde la pantalla de inicio.

## Desarrollo

Requiere Node 24 o posterior.

```sh
corepack pnpm install
corepack pnpm dev        # http://localhost:3000
corepack pnpm test
corepack pnpm build && corepack pnpm start
corepack pnpm --filter @eloup/web test:ui   # recorre la app compilada con Chrome o Edge
```

Cada push a `main` pasa los tests y publica la landing y la app en GitHub Pages.

| Ruta | Contenido |
| --- | --- |
| `apps/web/src/lib` | Lógica: sincronización, motor, clasificación, tácticas, coach, ejercicios |
| `apps/web/src/components`, `app` | Interfaz |
| `landing` | Página de presentación |
| `apps/api` | API original en Python. Ya no se usa; se conserva como referencia y aporta el libro de aperturas |
| `docs` | [Estado y decisiones](docs/ELOUP_STATUS.md), y la auditoría inicial |

## Licencia y créditos

El código es [MIT](LICENSE), a partir de [chess-coach](https://github.com/PrestonYadegar/chess-coach) de Preston Yadegar. La app incluye [Stockfish.js](https://github.com/nmrugg/stockfish.js) sin modificar, con licencia GPLv3; su código fuente está en ese repositorio. Los juegos de piezas son de varios autores y conservan su [licencia](apps/web/public/pieces/LICENSES.md) (MIT, GPL y CC0). Aperturas y problemas de [Lichess](https://lichess.org) (CC0). EloUp no está afiliada a Chess.com ni a Lichess.
