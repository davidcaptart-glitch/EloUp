import type { AreaId, ConceptLesson, Question } from "./academy";
import type { Color, ThemeId } from "./types";

// Lessons that explain an idea, show it on the board and then ask about it.
// tests/concepts.test.ts checks every position, move and answer with the engine.

interface Draft {
  level: 1 | 2 | 3;
  /** Side of the board I sit on, and whose moves must be sound. */
  side?: Color;
  what: string;
  spot: string;
  /** Start of the demonstration; by default, the start of a game. */
  fen?: string;
  /** "SAN | what it does". A "?" after the move marks a mistake shown on purpose. */
  demo?: string[];
  mistake: string;
  defend?: string;
  ask: Question[];
  theme?: ThemeId;
  history?: boolean;
}

const lesson = (area: AreaId, id: string, name: string, d: Draft): ConceptLesson => ({
  kind: "concept", id, name, area, level: d.level, side: d.side ?? "w", what: d.what, spot: d.spot, mistake: d.mistake, defend: d.defend, theme: d.theme, history: d.history,
  demo: d.demo ? {
    fen: d.fen,
    moves: d.demo.map((text) => {
      const [move, note = ""] = text.split(" | ");
      return { san: move.replace(/\?$/, ""), note, wrong: move.endsWith("?") };
    }),
  } : undefined,
  practice: d.ask,
});

/** Find the move. Other moves that the engine likes as much are accepted too. */
const find = (fen: string, ask: string, answers: string, why: string): Question => ({ kind: "move", fen, ask, answers: answers.split(" "), why });
/** Pick an answer; the right one goes first and the screen shuffles them. */
const pick = (ask: string, options: string[], why: string, fen?: string): Question => ({ kind: "pick", ask, options, why, fen });

const FUNDAMENTALS = [
  lesson("fundamentos", "tablero", "El tablero y el centro", {
    level: 1,
    what: "El tablero tiene 8 columnas, de la a a la h, y 8 filas, de la 1 a la 8. Cada casilla se llama por su columna y su fila: e4 es la columna e, fila 4. Las cuatro del medio (d4, e4, d5 y e5) son el centro, y desde ahí las piezas llegan a todas partes.",
    spot: "Colócalo con una casilla blanca en tu esquina derecha. La dama empieza en una casilla de su color.",
    demo: ["e4 | El peón va de e2 a e4. Ocupa el centro y vigila d5 y f5.", "e5 | El negro pone el suyo enfrente.", "Nf3 | Un caballo cerca del centro controla ocho casillas. En el borde, solo cuatro o menos.", "Nc6 | El negro también acerca una pieza al centro."],
    mistake: "Empezar moviendo los peones de los bordes. No abren paso a ninguna pieza útil ni discuten el centro.",
    ask: [
      pick("Con el tablero bien puesto, ¿de qué color es la casilla h1, a tu derecha con blancas?", ["Blanca", "Negra"], "Blanca a la derecha. Si no es así, el tablero está girado."),
      find("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "Ocupa el centro con un peón.", "e4 d4", "Un peón central gana espacio y abre paso a tus piezas."),
      pick("¿Qué forman las casillas a1, b2, c3 y d4?", ["Una diagonal", "Una columna", "Una fila"], "Se tocan por las esquinas y son todas del mismo color."),
    ],
  }),
  lesson("fundamentos", "piezas-largas", "Torre, alfil y dama", {
    level: 1, fen: "6k1/p4r2/8/8/2B5/8/8/R2QK3 w - - 0 1",
    what: "Son las piezas de largo alcance. La torre va en línea recta, el alfil en diagonal y la dama hace las dos cosas. Ninguna puede saltar por encima de otra pieza.",
    spot: "Sigue la línea con la vista hasta el final del tablero: el ataque de una pieza larga suele venir de lejos.",
    demo: ["Rxa7 | La torre recorre toda la columna y captura al final. Vale unos 5 puntos.", "Kf8 | El rey solo da un paso, en cualquier dirección.", "Bxf7 | El alfil captura en diagonal. Vale unos 3 puntos y nunca cambia de color.", "Kg7 | El rey no puede capturar el alfil: la torre lo defiende.", "Qg4+ | La dama une torre y alfil. Vale unos 9 puntos y es la más fuerte."],
    mistake: "Olvidar las diagonales largas. Muchos errores consisten en dejar una pieza en la línea de un alfil que está en la otra punta.",
    ask: [
      find("4k3/8/8/3r4/8/8/6B1/4K3 w - - 0 1", "Captura la torre.", "Bxd5", "g2, f3, e4 y d5 están en la misma diagonal."),
      find("4k3/8/8/8/8/1n5R/8/4K3 w - - 0 1", "Captura el caballo.", "Rxb3", "La torre recorre la fila 3 sin nadie en medio."),
      find("6k1/5pp1/7p/8/8/1b6/8/3QK3 w - - 0 1", "La dama puede ganar una pieza. ¿Cuál?", "Qxb3", "En diagonal, como un alfil. Nadie defendía b3."),
    ],
  }),
  lesson("fundamentos", "caballo-peon", "El caballo y el peón", {
    level: 1,
    what: "El caballo salta en forma de L, dos casillas y una hacia el lado, y es el único que pasa por encima de otras piezas. El peón avanza recto, pero captura en diagonal. En su primera jugada puede avanzar dos casillas.",
    spot: "El caballo siempre cambia de color al saltar. Si está en casilla negra, solo ataca casillas blancas.",
    demo: ["e4 | Primera jugada de este peón: puede avanzar dos casillas.", "d5 | El negro hace lo mismo y los peones se atacan.", "exd5 | El peón captura en diagonal, nunca de frente.", "Qxd5 | La dama recupera el peón.", "Nc3 | El caballo salta por encima de los peones y ataca a la dama."],
    mistake: "Creer que un peón amenaza lo que tiene delante. Justo ahí es donde se queda bloqueado.",
    ask: [
      find("4k3/8/8/2q5/8/3N4/8/4K3 w - - 0 1", "Captura la dama.", "Nxc5", "Dos casillas hacia arriba y una a la izquierda."),
      find("4k3/8/8/2r1b3/3P4/8/8/4K3 w - - 0 1", "Tu peón ataca dos piezas. Captura la que más vale.", "dxc5", "La torre vale 5 y el alfil 3."),
      pick("¿Qué pieza puede salir en la primera jugada de la partida sin mover antes ningún peón?", ["El caballo", "El alfil", "La torre"], "Es la única que salta por encima de los peones."),
    ],
  }),
  lesson("fundamentos", "cuenta", "Contar capturas", {
    level: 1, theme: "hanging", fen: "3r2k1/5ppp/4p3/3n4/2B5/2N5/5PPP/3R2K1 w - - 0 1",
    what: "Peón 1, caballo y alfil 3, torre 5 y dama 9. Antes de capturar una pieza defendida, cuenta: ¿cuántas piezas mías atacan la casilla y cuántas suyas la defienden? Si atacas con más y empiezas por la que menos vale, ganas material.",
    spot: "Hazlo cada vez que dos piezas choquen en la misma casilla.",
    demo: ["Bxd5 | El caballo de d5 tiene tres atacantes (alfil, caballo y torre) y dos defensores. Empiezas con una pieza de 3.", "exd5 | El negro recupera 3.", "Nxd5 | Y tú capturas otra vez. Has ganado un peón, y la torre defiende al caballo."],
    mistake: "Empezar la serie de capturas con la pieza cara. Si capturas primero con la torre, pierdes 5 a cambio de 3.",
    defend: "Si te atacan una pieza más veces de las que la defiendes, añade un defensor o apártala antes de que llegue la captura.",
    ask: [
      pick("Una pieza rival tiene dos defensores y la atacas con dos piezas que valen lo mismo que ella. ¿Ganas material?", ["No, el cambio queda igualado", "Sí, siempre"], "Hace falta un atacante más que defensores."),
      pick("¿Qué cambio te conviene, si nada más importa?", ["Mi alfil por su torre", "Mi torre por su caballo", "Mi dama por sus dos alfiles"], "Das 3 y recibes 5: ganas la calidad."),
      find("6k1/5ppp/4p3/3n4/2B5/2N5/5PPP/3R2K1 w - - 0 1", "Tres atacantes contra un defensor. Empieza bien la serie.", "Bxd5 Nxd5", "Primero una pieza de 3. La torre, la última."),
    ],
  }),
  lesson("fundamentos", "jaque", "Tres formas de salir del jaque", {
    level: 1,
    what: "Si tu rey está atacado, tienes que resolverlo en esa misma jugada. Hay tres formas: capturar la pieza que da jaque, tapar la línea o mover el rey.",
    spot: "Míralas siempre en ese orden. Capturar suele ser lo mejor y mover el rey, lo último.",
    demo: ["e4 | Partida normal.", "e5 | El negro responde.", "Nf3 | Atacas el peón.", "d6 | Lo defiende.", "Bb5+ | Jaque por la diagonal. El rey no puede quedarse así.", "c6 | El negro tapa y a la vez ataca el alfil: el jaque no ha servido de mucho."],
    mistake: "Dar jaque porque sí. Si el rival tapa con una jugada útil, le has regalado un tiempo.",
    defend: "Al caballo no se le puede tapar: salta. Contra su jaque solo queda capturarlo o mover el rey.",
    ask: [
      find("6k1/5ppp/8/8/4r3/5P2/6PP/4K3 w - - 0 1", "Estás en jaque. ¿Cuál es la mejor salida?", "fxe4", "Capturar quita el jaque y gana una torre."),
      find("6k1/4Rppp/8/8/8/8/3B1PPP/r5K1 w - - 0 1", "Aquí no puedes capturar ni mover el rey. Tapa bien.", "Be1 Re1", "La pieza que tapa debe quedar defendida por otra."),
      pick("Un caballo da jaque. ¿Qué no sirve?", ["Poner una pieza en medio", "Capturarlo", "Mover el rey"], "El caballo salta, así que no hay línea que tapar."),
    ],
  }),
  lesson("fundamentos", "ahogado", "Mate o ahogado", {
    level: 1, theme: "mate", fen: "7k/8/6K1/8/8/8/8/5Q2 w - - 0 1",
    what: "Hay mate cuando el rey está en jaque y no puede salir. Si no está en jaque pero su bando no tiene ninguna jugada legal, es ahogado: tablas, aunque te sobre una dama.",
    spot: "Con mucha ventaja y el rey rival solo, pregúntate antes de cada jugada: ¿le queda alguna casilla?",
    demo: ["Qf7? | El rey negro no está en jaque y no tiene casillas. Ahogado: tablas con una dama de más."],
    mistake: "Acercar la dama demasiado al rey acorralado sin dar jaque.",
    defend: "Si vas perdiendo y a tu rey no le quedan jugadas, intenta deshacerte de tus otras piezas: el ahogado te salva.",
    ask: [
      find("7k/8/6K1/8/8/8/8/5Q2 w - - 0 1", "La misma posición. Ahora da mate.", "Qf8#", "Jaque, y tu rey tapa g7 y h7."),
      pick("El rival no está en jaque y solo le queda el rey, sin ninguna casilla libre. ¿Qué pasa si le toca mover?", ["Tablas", "Ganas tú", "Pierde el turno"], "Es ahogado."),
    ],
  }),
  lesson("fundamentos", "enroque", "El enroque", {
    level: 1, theme: "king_safety",
    what: "El rey avanza dos casillas hacia la torre y la torre salta a su otro lado. En una jugada pones el rey a salvo y sacas la torre. No vale si el rey o esa torre ya se han movido, si hay piezas en medio, o si el rey está en jaque, pasa por una casilla atacada o acaba en una.",
    spot: "Procura enrocar en las diez primeras jugadas, antes de que se abra el centro.",
    demo: ["e4 | Abres paso al alfil.", "e5 | El negro responde.", "Nf3 | Primera pieza fuera.", "Nc6 | Defiende el peón.", "Bc4 | Segunda. Ya no queda nada entre el rey y la torre.", "Bc5 | El negro se prepara también.", "O-O | Enroque corto. El rey queda en g1 y la torre en f1."],
    mistake: "Enrocar y luego avanzar los peones de delante del rey sin motivo. Son su muro.",
    defend: "Si el rival no ha enrocado, abre el centro: su rey se queda en medio.",
    ask: [
      pick("El alfil negro mira a g1. ¿Puede el blanco enrocar corto?", ["No: el rey acabaría en jaque", "Sí, porque ahora no está en jaque", "Sí, pero solo si captura antes"], "El rey no puede terminar el enroque en una casilla atacada.", "4k3/pppp1ppp/8/2b5/8/8/PPPP2PP/RNBQK2R w KQ - 0 1"),
      find("r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 5", "Pon el rey a salvo.", "O-O", "Rey protegido y torre lista."),
      pick("Moviste el rey y luego volvió a su casilla. ¿Puedes enrocar?", ["No, ya nunca", "Sí, si han pasado tres jugadas", "Sí, pero solo largo"], "Haber movido el rey quita el derecho para toda la partida."),
    ],
  }),
  lesson("fundamentos", "tablas", "Las formas de empatar", {
    level: 1, theme: "endgame", fen: "6k1/6p1/8/7Q/8/8/1qr3PP/7K w - - 0 1",
    what: "Hay tablas por ahogado, por acuerdo, por repetir tres veces la misma posición, por 50 jugadas de cada uno sin capturas ni avances de peón, y cuando ya no quedan piezas para dar mate.",
    spot: "Si vas mal y puedes dar jaques sin parar, tienes tablas: es el jaque perpetuo.",
    demo: ["Qe8+ | Vas con una torre menos, pero el rey negro está abierto.", "Kh7 | Su única casilla.", "Qh5+ | Otro jaque.", "Kg8 | Vuelve, porque no tiene otra.", "Qe8+ | Y así hasta repetir tres veces. Tablas."],
    mistake: "Rendirse o seguir atacando a la desesperada cuando había un perpetuo.",
    defend: "Si vas ganando, prepara un refugio para tu rey antes de capturar cosas lejos.",
    ask: [
      pick("¿Con qué material no se puede dar mate a un rey solo?", ["Rey y caballo", "Rey y torre", "Rey y peón"], "Con un caballo o un alfil no hay mate posible: tablas inmediatas. El peón sí vale, porque puede coronar."),
      find("6k1/6p1/8/7Q/8/8/1qr3PP/7K w - - 0 1", "Tienes una torre menos. Salva la partida.", "Qe8+", "Empieza el jaque perpetuo."),
      pick("¿Qué reinicia la cuenta de las 50 jugadas?", ["Una captura o mover un peón", "Dar jaque", "Mover el rey"], "Son las jugadas que no tienen vuelta atrás."),
    ],
  }),
  lesson("fundamentos", "notacion", "Leer una partida", {
    level: 1,
    what: "Cada jugada se escribe con el dibujo de la pieza y la casilla de llegada. El peón no lleva dibujo. La x es captura, el + jaque, la # mate, O-O enroque corto y O-O-O largo. Un archivo PGN guarda la partida entera y un FEN, una sola posición.",
    spot: "En la revisión de tus partidas verás también signos: ! buena, !! brillante, ? error, ?? error grave, !? interesante y ?! dudosa.",
    demo: ["e4 | «e4»: un peón va a e4. Sin dibujo, siempre es un peón.", "e5 | La respuesta negra se escribe al lado, en el mismo número.", "Nf3 | El dibujo del caballo y su casilla de llegada.", "Nc6 | Lo mismo para el negro.", "Bb5 | El alfil va a b5.", "a6 | Un peón.", "Bxc6 | La x indica que captura en c6.", "dxc6 | Cuando captura un peón se escribe su columna de origen: d.", "O-O | Enroque corto."],
    mistake: "Confundir la casilla de salida con la de llegada. Se anota siempre adónde va la pieza.",
    ask: [
      pick("¿Qué significa «??» detrás de una jugada?", ["Error grave", "Jugada brillante", "Jugada dudosa"], "Dos interrogaciones: pierde algo importante."),
      pick("¿Qué es «exd5»?", ["El peón de la columna e captura en d5", "Una pieza de e5 va a d5", "El peón de d5 captura en e"], "La primera letra es la columna de la que sale el peón."),
      pick("Quieres guardar solo la posición de un tablero. ¿Qué usas?", ["Un FEN", "Un PGN"], "El FEN es una foto y el PGN, la película entera."),
    ],
  }),
];

const TACTICS = [
  lesson("tactica", "indefensas", "Piezas indefensas", {
    level: 1, theme: "fork", fen: "r5k1/p4ppp/8/6b1/8/7P/5PP1/3Q2K1 w - - 0 1",
    what: "Una pieza sin defensor es un blanco. Si hay dos, casi siempre existe una jugada que las ataca a la vez. La mayoría de las tácticas empiezan así.",
    spot: "Antes de calcular, busca las piezas rivales que nadie defiende. Haz lo mismo con las tuyas.",
    demo: ["Qd5 | Torre de a8 y alfil de g5, las dos sin defensa. La dama ataca ambas desde el centro.", "Rd8 | El negro salva la torre atacando a tu dama.", "Qxg5 | Capturas el alfil y sigues atacando la torre."],
    mistake: "Mirar solo la pieza que acaba de mover el rival y no las que llevan rato sueltas.",
    defend: "Al terminar tu jugada, repasa: ¿tengo algo sin defender? Junta tus piezas para que se protejan.",
    ask: [
      find("r5k1/p4ppp/8/6b1/8/7P/5PP1/3Q2K1 w - - 0 1", "Encuentra la casilla que ataca las dos piezas sueltas.", "Qd5", "Desde el centro la dama llega a los dos lados."),
      find("4k3/pp4pp/8/8/7n/8/PP4P1/3QK3 w - - 0 1", "Gana el caballo con un jaque.", "Qa4+", "La dama da jaque y ataca h4 por la fila 4."),
    ],
  }),
  lesson("tactica", "desviacion", "Desviación", {
    level: 2, theme: "calculation", fen: "r4k2/4qp2/8/8/8/8/4QPP1/6KR w - - 0 1",
    what: "Una pieza rival cumple una misión: defender una casilla o a otra pieza. La obligas a irse, con un jaque o una oferta, y la misión queda sin hacer.",
    spot: "Pregunta qué pieza sostiene lo que quieres capturar y cómo echarla de ahí. El rey también defiende, y es el que más obedece a los jaques.",
    demo: ["Rh8+ | La dama negra solo tiene un defensor: el rey. El jaque lo echa.", "Kg7 | Ataca la torre, pero ya no defiende e7.", "Qxe7 | Capturas la dama.", "Rxh8 | El negro se lleva la torre. Has cambiado una torre por una dama."],
    mistake: "Cambiar las damas sin más. Capturando primero en e7, el rey recupera y no has ganado nada.",
    defend: "No confíes una pieza valiosa solo a tu rey: basta un jaque para dejarla sola.",
    ask: [
      find("r4k2/4qp2/8/8/8/8/4QPP1/6KR w - - 0 1", "Echa al defensor de la dama.", "Rh8+", "El rey tiene que apartarse y la dama cae."),
      pick("¿Qué consigue una desviación?", ["Que el defensor abandone su puesto", "Que el rey entre en una casilla mala", "Que dos piezas se tapen"], "Llevar una pieza a una casilla mala es otra cosa: la atracción."),
    ],
  }),
  lesson("tactica", "atraccion", "Atracción", {
    level: 2, theme: "fork", fen: "3q2k1/pp4p1/8/6N1/8/8/PP3PP1/6KR w - - 0 1",
    what: "Es lo contrario de la desviación: en lugar de echar a una pieza, la llevas a una casilla mala para ella. Muchas veces es el rey, atraído con un sacrificio.",
    spot: "Busca la combinación al revés: ¿dónde tendría que estar el rey para que mi golpe funcione?",
    demo: ["Rh8+ | Sacrificas la torre para llevar el rey a h8.", "Kxh8 | Obligado: el caballo vigila f7 y h7.", "Nf7+ | Ahora sí hay doble ataque: rey y dama.", "Kg8 | El rey se aparta.", "Nxd8 | Diste una torre y recibes la dama. Te queda un caballo de más."],
    mistake: "Descartar una entrega antes de mirar la jugada siguiente.",
    defend: "Desconfía de las capturas obligadas cerca de tu rey. Cuenta los saltos de caballo antes de aceptar.",
    ask: [
      find("3q2k1/pp4p1/8/6N1/8/8/PP3PP1/6KR w - - 0 1", "Atrae al rey a la casilla mala.", "Rh8+", "En h8 el rey queda a tiro del caballo."),
      find("r4r1k/6pp/7N/8/2Q5/8/5PPP/6K1 w - - 0 1", "Atrae la torre a g8 para encerrar al rey.", "Qg8+", "La torre captura y el caballo da mate en f7: el mate de la coz."),
    ],
  }),
  lesson("tactica", "sobrecarga", "Sobrecarga", {
    level: 2, theme: "calculation", fen: "1r1q2k1/5ppp/8/3b4/6Q1/8/5PPP/1R1R2K1 w - - 0 1",
    what: "Una pieza que defiende dos cosas a la vez está sobrecargada. Si la obligas a atender una, la otra cae.",
    spot: "Haz la lista de lo que defiende cada pieza rival. La dama suele tener demasiado trabajo.",
    demo: ["Rxb8 | La dama negra defiende la torre de b8 y el alfil de d5. Capturas la primera.", "Qxb8 | Atiende un lado.", "Rxd5 | Y abandona el otro: ganas un alfil."],
    mistake: "Capturar en el orden equivocado. Empieza por la captura que obliga a responder.",
    defend: "Usa defensores baratos, como peones, y deja libre a la dama.",
    ask: [
      find("1r1q2k1/5ppp/8/3b4/6Q1/8/5PPP/1R1R2K1 w - - 0 1", "Aprovecha que la dama defiende dos piezas.", "Rxb8", "Tras el cambio de torres, el alfil queda solo."),
      pick("¿Qué pieza es mejor defensora?", ["Un peón", "La dama", "La torre"], "Vale poco: el rival no puede capturar a su lado sin perder material."),
    ],
  }),
  lesson("tactica", "interferencia", "Interferencia", {
    level: 3, theme: "calculation", fen: "8/1k5P/8/8/8/3K4/4N3/b7 w - - 0 1",
    what: "Pones una pieza en medio de la línea que une a un defensor con lo que defiende. Aunque la capturen, la línea se ha roto el tiempo suficiente.",
    spot: "Aparece mucho cuando un alfil o una torre vigilan de lejos la casilla de coronación.",
    demo: ["Nd4 | El alfil vigila h8 desde a1. El caballo se mete en la diagonal, defendido por el rey.", "Bxd4 | El alfil captura.", "Kxd4 | Y desaparece. Nadie vigila h8.", "Kc7 | El rey está demasiado lejos.", "h8=Q | Nueva dama."],
    mistake: "Coronar con prisa: el alfil captura la dama recién nacida y se acabó la ventaja.",
    defend: "Vigila la casilla desde el lado por el que no te puedan tapar, o acerca antes el rey.",
    ask: [
      find("8/1k5P/8/8/8/3K4/4N3/b7 w - - 0 1", "Corta la diagonal del alfil.", "Nd4 Nc3", "En d4 o c3 el rey defiende al caballo."),
    ],
  }),
  lesson("tactica", "intermedia", "La jugada intermedia", {
    level: 2, theme: "calculation", fen: "4r1k1/5pp1/7p/8/8/5N2/3q1PPP/4R1K1 w - - 0 1",
    what: "El rival acaba de capturar y espera que recuperes. Antes de hacerlo, intercalas una amenaza mayor. También se llama zwischenzug.",
    spot: "Cada vez que vayas a recapturar en automático, para un segundo: ¿hay antes algún jaque?",
    demo: ["Rxe8+ | El negro acaba de capturar tu dama en d2. Antes de recuperarla, te llevas una torre con jaque.", "Kh7 | Tiene que salir del jaque.", "Nxd2 | Y ahora sí, la dama."],
    mistake: "Recapturar al instante. Aquí, capturar primero la dama permite al negro llevarse tu torre.",
    defend: "Al calcular un cambio, comprueba si tu rival tiene un jaque a mitad de camino.",
    ask: [
      find("4r1k1/5pp1/7p/8/8/5N2/3q1PPP/4R1K1 w - - 0 1", "La dama no se escapa. ¿Qué haces antes?", "Rxe8+", "Un jaque que además gana una torre."),
      pick("¿Qué convierte una jugada en «intermedia»?", ["Interrumpe una serie de cambios con una amenaza más fuerte", "Se juega en el medio juego", "Mueve una pieza al centro"], "El rival tiene que responder a ella antes de seguir."),
    ],
  }),
  lesson("tactica", "atrapada", "Pieza atrapada", {
    level: 2, theme: "calculation", fen: "r4rk1/ppp2ppp/8/8/8/3B4/bPP2PPP/2KR3R w - - 0 1",
    what: "Una pieza sin casillas seguras está perdida aunque nadie la ataque todavía. Le cierras la salida y vas a por ella sin prisa.",
    spot: "Fíjate en los alfiles que capturan peones en la esquina y en los caballos del borde.",
    demo: ["b3 | El alfil ha capturado en a2 y esta jugada le cierra la vuelta.", "a5 | Intenta abrirse paso.", "Kb2 | El rey va a por él.", "a4 | Última defensa.", "Kxa2 | Alfil capturado.", "axb3+ | El negro saca un par de peones.", "Kxb3 | Te quedas con una pieza de más."],
    mistake: "Atacar la pieza antes de cerrar la salida: se escapa.",
    defend: "Antes de capturar un peón lejano, comprueba el camino de vuelta.",
    ask: [
      find("r4rk1/ppp2ppp/8/8/8/3B4/bPP2PPP/2KR3R w - - 0 1", "Cierra la jaula.", "b3", "El alfil ya no puede salir de a2."),
      pick("¿Cuántas casillas tiene un caballo en la esquina?", ["Dos", "Cuatro", "Ocho"], "Por eso es tan fácil atraparlo ahí."),
    ],
  }),
];

const PATTERNS = [
  lesson("patrones", "pasillo-dos", "Abrir el pasillo por la fuerza", {
    level: 2, theme: "back_rank", fen: "r2r2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1",
    what: "El rey está encerrado por sus peones, pero la última fila tiene defensores. Si atacas con más piezas de las que defienden, puedes entregar la dama para llegar.",
    spot: "Rey en la primera fila sin peón movido, y tú con dama y torre en la misma columna.",
    demo: ["Qxd8+ | Entregas la dama por la torre.", "Rxd8 | Única captura.", "Rxd8# | El segundo atacante remata."],
    mistake: "Contar solo las piezas y olvidar que la última captura es mate.",
    defend: "Mueve un peón del enroque cuando tengas un momento tranquilo.",
    ask: [
      find("r2r2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1", "Mate en dos.", "Qxd8+", "Dos atacantes contra un defensor en d8."),
      find("3r2k1/pp3ppp/8/8/8/8/PPR2PPP/6K1 w - - 0 1", "Ahora el pasillo débil es el tuyo. Protégete.", "h3 g3 Kf1", "El negro amenazaba mate en d1. Una casilla de escape basta."),
    ],
  }),
  lesson("patrones", "damiano", "Mate de Damiano", {
    level: 2, theme: "mate", fen: "5rk1/6p1/6P1/8/8/8/1Q6/K6R w - - 0 1",
    what: "Un peón en g6 le quita al rey la casilla f7. Si la dama llega a h7, es mate. La torre se sacrifica para abrirle camino. Lo publicó el boticario portugués Damiano en 1512.",
    spot: "Peón tuyo en g6 o h6 frente al enroque y la columna h abierta.",
    demo: ["Rh8+ | La torre se entrega y deja libre la columna con jaque.", "Kxh8 | Obligado.", "Qh2+ | La dama llega con otro jaque.", "Kg8 | Única casilla.", "Qh7# | El peón de g6 defiende la dama y tapa f7."],
    mistake: "Llevar primero la dama sin jaque. El rey aprovecha para escapar.",
    defend: "No dejes que un peón rival se instale en g6 con la columna h abierta.",
    ask: [
      find("5rk1/6p1/6P1/8/8/8/1Q6/K6R w - - 0 1", "Mate en tres.", "Rh8+", "Todas las jugadas son jaque: el negro nunca respira."),
      find("5r1k/6p1/6P1/8/8/8/1Q6/K7 w - - 0 1", "La torre ya se ha entregado. Llega a h7 con jaque.", "Qh2+", "El rey solo puede ir a g8, y la dama da mate en h7."),
    ],
  }),
  lesson("patrones", "lolli", "Mate con dama y peón en g7", {
    level: 1, theme: "mate", fen: "5rk1/5p1p/5PpQ/8/8/8/5PPP/6K1 w - - 0 1",
    what: "Un peón en f6 y la dama en h6 forman una pareja mortal: la dama entra en g7 protegida por el peón.",
    spot: "El rival avanzó el peón de g y tú tienes un peón en f6. Lleva la dama a h6 cuanto antes.",
    demo: ["Qg7# | Protegida por el peón. El rey no tiene a dónde ir."],
    mistake: "Cambiar el peón de f6. Es la pieza más importante del ataque.",
    defend: "Pon el rey en h8 y una torre en g8 antes de que llegue la dama, o captura el peón de f6.",
    ask: [
      find("5rk1/5p1p/5PpQ/8/8/8/5PPP/6K1 w - - 0 1", "Mate en una.", "Qg7#", "Peón y dama juntos."),
      find("5rk1/5p1p/5Pp1/8/3Q4/8/5PPP/6K1 w - - 0 1", "Lleva la dama a la casilla mortal.", "Qh4 Qd2 Qe3 Qf4 Qg4", "Desde ahí entra en h6 y da mate en g7."),
    ],
  }),
];

const STRATEGY = [
  lesson("estrategia", "peor-pieza", "Mejora tu peor pieza", {
    level: 2, theme: "positional", fen: "r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 1",
    what: "Cuando no hay nada que atacar ni que defender, busca la pieza que menos hace y ponla a trabajar. Es la forma más sencilla de tener siempre un plan.",
    spot: "Posición tranquila, sin capturas ni amenazas, y no sabes qué jugar.",
    demo: ["Rc1 | La torre de a1 no hacía nada. En la columna abierta sí.", "Rc8 | El negro hace lo mismo.", "Qe2 | La dama deja sitio y une las torres.", "Qb6 | El negro busca actividad."],
    mistake: "Mover otra vez la pieza que ya estaba bien, o avanzar un peón sin motivo.",
    ask: [
      pick("¿Cuál es la peor pieza blanca?", ["La torre de a1", "El caballo de c3", "El alfil de d3"], "Sigue en su casilla de salida y no ataca nada.", "r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 1"),
      find("r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 1", "Ponla a trabajar.", "Rc1", "Columna abierta para la torre."),
    ],
  }),
  lesson("estrategia", "alfil-malo", "Alfil bueno y alfil malo", {
    level: 2, theme: "positional",
    what: "Un alfil es malo cuando sus propios peones centrales están en casillas de su color y le cierran el paso. El bueno corre por las casillas del color contrario.",
    spot: "Mira el color de tus peones fijos del centro. El alfil de ese color es el que sufre.",
    demo: ["e4 | Empieza una Defensa Francesa.", "e6 | Sólida, pero encierra al alfil de c8.", "d4 | Centro doble.", "d5 | Los peones negros quedan en casillas blancas.", "e5 | Cierras el centro: el alfil de c8 será malo mucho tiempo.", "c5 | El negro ataca la base de tu cadena.", "c3 | La sostienes.", "Nc6 | Más presión sobre d4.", "Nf3 | Defiendes otra vez.", "Bd7 | El alfil malo busca salida por b5."],
    mistake: "Cambiar tu alfil bueno por el malo del rival.",
    defend: "Si tienes el malo, cámbialo, sácalo fuera de la cadena o rompe con los peones que lo encierran.",
    ask: [
      pick("Peones negros en d5 y e6. ¿Cuál es su alfil malo?", ["El de casillas blancas", "El de casillas negras"], "d5 y e6 son casillas blancas.", "r2qkbnr/pp1b1ppp/2n1p3/2ppP3/3P4/2P2N2/PP3PPP/RNBQKB1R w KQkq - 0 6"),
      pick("Tu rival tiene un alfil malo. ¿Qué te conviene?", ["Dejárselo y evitar cambiarlo", "Cambiarlo cuanto antes"], "Mientras siga en el tablero, juega casi con una pieza menos."),
    ],
  }),
  lesson("estrategia", "espacio", "La ventaja de espacio", {
    level: 2, theme: "positional",
    what: "Tiene más espacio quien ha llevado sus peones más lejos: sus piezas tienen más casillas detrás. Al que está apretado le estorban las suyas.",
    spot: "Cuenta las casillas que controlas en el campo rival.",
    demo: ["d4 | Primer peón central.", "Nf6 | El negro deja el centro por ahora.", "c4 | Más espacio en el flanco de dama.", "g6 | Preparará el alfil en g7.", "Nc3 | Apoyas e4.", "Bg7 | El alfil mira al centro desde lejos.", "e4 | Tres peones en la cuarta fila: mucho espacio.", "d6 | El negro se queda en tres filas, sólido.", "Nf3 | Desarrollas sin prisa.", "O-O | El negro enroca.", "Be2 | Preparas el enroque.", "e5 | El negro golpea el centro: es lo que debe hacer quien tiene menos espacio."],
    mistake: "Cambiar piezas cuando tienes más espacio: alivias al rival.",
    defend: "Con poco espacio, cambia piezas y golpea el centro con un peón.",
    ask: [
      pick("Tienes más espacio. ¿Qué evitas?", ["Cambiar piezas sin motivo", "Desarrollar las torres", "Enrocar"], "Cada cambio le hace sitio al rival."),
      pick("Estás apretado. ¿Qué buscas?", ["Una ruptura de peones y algún cambio", "Mover el rey al centro", "Esperar sin tocar nada"], "Hay que abrir ventanas."),
    ],
  }),
];

const OPENING_IDEAS = [
  lesson("aperturas", "principios", "Los tres objetivos de la apertura", {
    level: 1, theme: "opening",
    what: "Ocupar el centro, sacar las piezas menores y enrocar. Si después de diez jugadas has hecho las tres cosas y las torres se ven entre sí, has jugado bien la apertura, sepas o no cómo se llama.",
    spot: "En cada jugada pregúntate: ¿saca una pieza nueva? Si no, que haya una buena razón.",
    demo: ["e4 | Centro.", "e5 | Centro.", "Nf3 | Pieza nueva que además ataca.", "Nc6 | Pieza nueva que defiende.", "Bc4 | Otra pieza, mirando a f7.", "Bc5 | Igual.", "O-O | Rey a salvo en la jugada 4.", "Nf6 | El negro ya puede enrocar.", "d3 | Defiendes e4 y abres paso al otro alfil.", "d6 | El negro hace lo mismo."],
    mistake: "Mover dos veces la misma pieza o capturar un peón lejano mientras las demás siguen en casa.",
    ask: [
      find("r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", "Saca una pieza nueva hacia un buen sitio.", "Bb5 Bc4 Nc3 d4", "Desarrollas y sigues peleando por el centro."),
      pick("¿Qué quiere decir «conectar las torres»?", ["Que no quede ninguna pieza entre ellas en la primera fila", "Ponerlas en la misma columna", "Haber enrocado"], "Es la señal de que el desarrollo ha terminado."),
    ],
  }),
  lesson("aperturas", "dama-pronto", "No saques la dama demasiado pronto", {
    level: 1, side: "b", theme: "opening",
    what: "La dama vale tanto que tiene que huir de cualquier pieza. Si sale en las primeras jugadas, el rival desarrolla atacándola y gana tiempo gratis.",
    spot: "Aquí juegas con negras contra un rival que busca el mate del pastor.",
    demo: ["e4 | El blanco abre.", "e5 | Respondes en el centro.", "Qh5 | Dama fuera en la segunda jugada: ataca e5 y mira a f7.", "Nc6 | Defiendes el peón desarrollando.", "Bc4 | Amenaza mate en f7.", "g6 | Tapas la diagonal y echas a la dama.", "Qf3 | Insiste con la misma amenaza.", "Nf6 | Tapas otra vez con una pieza nueva. Ya tienes dos caballos fuera y él mueve siempre la dama."],
    mistake: "Asustarse y mover peones sin orden. Basta con defender desarrollando.",
    ask: [
      find("r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3", "El blanco amenaza mate en f7. Páralo.", "g6 Qe7 Qf6", "Tapas o defiendes f7. Echar a la dama gana además un tiempo."),
      pick("¿Por qué molesta tener la dama fuera tan pronto?", ["El rival la ataca con piezas que quería sacar igualmente", "Está prohibido", "La dama vale menos al principio"], "Tú mueves una vez y él también, pero solo él desarrolla."),
    ],
  }),
];

const MIDDLE = [
  lesson("medio-juego", "sacrificio-griego", "El sacrificio en h7", {
    level: 2, theme: "king_safety", fen: "rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 7",
    what: "Alfil por el peón de h7, jaque de caballo en g5 y dama a h5. Es el ataque clásico contra el enroque cuando el caballo de f6 ya no está.",
    spot: "Necesitas alfil en d3, caballo que llegue a g5, dama que llegue a h5 y que el negro no pueda defender h7 a tiempo.",
    demo: ["Bxh7+ | El rey se queda sin su mejor peón.", "Kxh7 | Acepta.", "Ng5+ | Segundo jaque. El alfil de c1 protege al caballo.", "Kg8 | La retirada natural.", "Qh5 | Amenaza mate en h7.", "Re8 | Deja sitio para huir.", "Qxf7+ | Quitas otro peón con jaque.", "Kh8 | Vuelve al rincón.", "Qh5+ | Otra vez.", "Kg8 | Única casilla.", "Qh7+ | Ahora sí, lo persigues.", "Kf8 | Intenta escapar.", "Qh8+ | No le dejas parar.", "Ke7 | Última casilla.", "Qxg7# | Mate en medio del tablero."],
    mistake: "Hacerlo por costumbre. Si el rival puede defender h7 con un alfil o un caballo, solo has regalado una pieza.",
    defend: "Mantén un caballo en f6 o la posibilidad de llevar un alfil a f5 o e4.",
    ask: [
      find("rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 7", "Empieza el ataque.", "Bxh7+", "Están las tres piezas: alfil, caballo y dama."),
      pick("¿Qué pieza negra suele impedir este ataque?", ["El caballo de f6", "La torre de a8", "El peón de a7"], "Defiende h7 y vigila h5."),
    ],
  }),
  lesson("medio-juego", "flancos-opuestos", "Enroques opuestos", {
    level: 2, theme: "king_safety",
    what: "Si cada rey está en un flanco, los dos podéis lanzar peones contra el otro sin debilitar el propio enroque. Gana quien llega antes: cada jugada cuenta.",
    spot: "Uno ha enrocado corto y el otro largo.",
    demo: ["e4 | Camino del Dragón, la carrera más famosa.", "c5 | Defensa Siciliana.", "Nf3 | Desarrollo.", "d6 | Prepara el resto.", "d4 | Abres el centro.", "cxd4 | Cambio.", "Nxd4 | Caballo al centro.", "Nf6 | Ataca e4.", "Nc3 | Lo defiendes.", "g6 | El Dragón.", "Be3 | Preparas el enroque largo.", "Bg7 | Alfil a la gran diagonal.", "f3 | Sostienes e4 y preparas g4.", "O-O | El negro enroca corto.", "Qd2 | Dama y alfil apuntan a h6.", "Nc6 | Desarrolla.", "Bc4 | Frenas la ruptura en d5.", "Bd7 | Prepara la torre en c8.", "O-O-O | Enroques opuestos. Tú irás con h4 y h5; él, por la columna c."],
    mistake: "Perder tiempos en capturar peones o defender amenazas pequeñas.",
    defend: "La mejor defensa suele ser atacar más rápido o cambiar las damas.",
    ask: [
      pick("Tú has enrocado largo y el rival corto. ¿Qué peones avanzas?", ["Los de g y h", "Los de a y b", "Ninguno"], "Van contra su rey y no destapan el tuyo."),
      pick("Tu ataque llega tarde. ¿Qué cambio te ayuda más?", ["El de damas", "El de peones de tu enroque"], "Sin damas, casi todos los ataques se apagan."),
    ],
  }),
  lesson("medio-juego", "rey-centro", "Atacar a un rey en el centro", {
    level: 2, theme: "king_safety",
    what: "Un rey sin enrocar es un blanco si puedes abrir líneas. Vale la pena entregar material para que no se vaya.",
    spot: "El rey rival sigue en e8, tú ya estás desarrollado y el centro se puede abrir.",
    demo: ["e4 | Italiana.", "e5 | Respuesta clásica.", "Nf3 | Ataca e5.", "Nc6 | Defiende.", "Bc4 | Mira a f7.", "Nf6 | Defensa de los dos caballos.", "Ng5 | Dos atacantes sobre f7.", "d5 | El negro corta la diagonal.", "exd5 | Capturas.", "Nxd5 | Recapturar así es arriesgado.", "Nxf7 | El ataque Fegatello: caballo por sacar al rey.", "Kxf7 | El rey sale.", "Qf3+ | Jaque y ataque al caballo de d5.", "Ke6 | Tiene que defenderlo con el rey.", "Nc3 | Sumas otra pieza. El rey negro está en medio del tablero."],
    mistake: "Dar jaques sueltos en lugar de traer más piezas al ataque.",
    defend: "Enroca a tiempo. En esta apertura, el negro debe llevar el caballo a a5 en vez de recapturar.",
    ask: [
      find("r1bqkb1r/ppp2ppp/2n5/3np1N1/2B5/8/PPPP1PPP/RNBQK2R w KQkq - 0 6", "Saca al rey al centro.", "Nxf7 d4", "El sacrificio en f7 o abrir antes con d4: las dos aprovechan el rey sin enrocar."),
      pick("Entregaste una pieza por ataque. ¿Qué haces después?", ["Traer más piezas", "Recuperar material cuanto antes", "Cambiar damas"], "Un ataque se gana con más atacantes que defensores."),
    ],
  }),
  lesson("medio-juego", "simplificar", "Con ventaja, cambia piezas", {
    level: 1, theme: "endgame", fen: "3r4/pp2kpp1/7p/8/8/2N5/PP3PPP/3R2K1 w - - 0 1",
    what: "Si tienes una pieza de más, cada cambio aumenta la diferencia: 13 contra 10 no es lo mismo que 3 contra 0. Cambia piezas y conserva peones, que son los que coronarán.",
    spot: "Vas con ventaja de material y el rival propone un cambio, o puedes forzarlo.",
    demo: ["Rxd8 | Quitas su última pieza activa.", "Kxd8 | Recupera.", "Kf1 | Sin torres ya no hay peligro: el rey al centro.", "Ke7 | El negro hace lo mismo.", "Ke2 | Tu caballo y tu rey juegan contra un rey solo."],
    mistake: "Cambiar también los peones. Sin ellos, una pieza de más puede no bastar.",
    defend: "Si vas perdiendo, haz lo contrario: cambia peones y evita cambiar piezas.",
    ask: [
      find("3r4/pp2kpp1/7p/8/8/2N5/PP3PPP/3R2K1 w - - 0 1", "Tienes un caballo de más. Simplifica.", "Rxd8 Nd5+", "Menos piezas, más peso tiene la que te sobra."),
      pick("Tienes un caballo de menos. ¿Qué prefieres cambiar?", ["Peones", "Torres", "Damas"], "Sin peones, el rival quizá no pueda ganar."),
    ],
  }),
  lesson("medio-juego", "defensa-activa", "Defender con actividad", {
    level: 2, theme: "king_safety", fen: "6k1/pp3pp1/2b4p/8/8/6Pq/PP2BP1P/3Q2K1 w - - 0 1",
    what: "Ante una amenaza no basta con aguantar. La mejor defensa la para y a la vez ataca, cambia una pieza atacante o mejora la tuya.",
    spot: "Primero, localiza la amenaza exacta. Después, busca una defensa que además haga algo.",
    demo: ["Bf1 | El negro amenaza mate en g2. El alfil lo defiende y ataca a la dama.", "Qf5 | Tiene que retirarse.", "Bg2 | Ofreces el cambio del mejor atacante negro."],
    mistake: "Parar la amenaza con la primera jugada que aparece, aunque deje tus piezas pasivas.",
    ask: [
      find("6k1/pp3pp1/2b4p/8/8/6Pq/PP2BP1P/3Q2K1 w - - 0 1", "Amenazan mate en g2. Defiéndete.", "Bf1 Bf3 f3", "Defiendes g2 o cortas la diagonal."),
      pick("¿Cuál es la mejor pieza rival para cambiar cuando te atacan?", ["La que más participa en el ataque", "La que menos vale", "La que está más lejos"], "Sin ella, el ataque se queda sin fuerza."),
    ],
  }),
];

const ENDINGS = [
  lesson("finales", "ruptura", "La ruptura de peones", {
    level: 2, theme: "endgame", fen: "6k1/ppp5/8/PPP5/8/8/8/6K1 w - - 0 1",
    what: "Tres peones contra tres, frente a frente. Entregando dos, el tercero corona. Funciona si el rey rival está lejos.",
    spot: "Peones bloqueados, los tuyos más avanzados y los reyes en el otro lado.",
    demo: ["b6 | Se entrega el peón del medio.", "axb6 | Si capturara con el otro, sería igual al revés.", "c6 | Y ahora el de al lado.", "bxc6 | El camino queda abierto.", "a6 | Nadie llega a tiempo: será dama."],
    mistake: "Avanzar primero un peón lateral. El rival bloquea y se acabó.",
    defend: "Si te toca mover a ti, avanza el peón del medio una casilla y no habrá ruptura.",
    ask: [
      find("6k1/ppp5/8/PPP5/8/8/8/6K1 w - - 0 1", "¿Qué peón empieza?", "b6", "El del medio, siempre."),
      find("6k1/pp6/1p6/P1P5/8/8/8/6K1 w - - 0 1", "El negro ha capturado con el peón de c. ¿Y ahora?", "a6", "La misma idea por el otro lado: el peón de c corona."),
    ],
  }),
  lesson("finales", "triangulacion", "Zugzwang y triangulación", {
    level: 3, theme: "endgame", fen: "2k5/8/p1P5/P2K4/8/8/8/8 w - - 0 1",
    what: "Hay posiciones en las que mover es una desgracia: eso es el zugzwang. Triangular es dar un rodeo con el rey, en tres pasos en lugar de dos, para llegar a la misma posición pero con el turno del rival.",
    spot: "Finales de reyes y peones donde tú tienes más casillas para maniobrar que él.",
    demo: ["Kd4 | Empieza el rodeo.", "Kd8 | El negro solo puede ir y venir.", "Kc4 | Segundo lado del triángulo.", "Kc8 | Vuelve.", "Kd5 | La misma posición del principio, pero ahora mueve el negro.", "Kd8 | Tiene que ceder.", "Kd6 | Ganas la oposición.", "Kc8 | Sin nada mejor.", "c7 | El peón obliga al rey a apartarse.", "Kb7 | Única casilla.", "Kd7 | Y el peón corona."],
    mistake: "Avanzar los peones con prisa y dejar al rival ahogado o bloqueando.",
    ask: [
      pick("¿Qué es el zugzwang?", ["Tener que mover cuando cualquier jugada empeora tu posición", "Un jaque doble", "Quedarse sin tiempo"], "En el ajedrez no se puede pasar el turno."),
      pick("¿Para qué sirve triangular?", ["Para pasarle el turno al rival", "Para avanzar más rápido", "Para dar jaque"], "Llegas a la misma casilla gastando una jugada más."),
    ],
  }),
];

const CALCULATION = [
  lesson("calculo", "forzantes", "Jaques, capturas y amenazas", {
    level: 1, theme: "calculation", fen: "r1b2rk1/pp3ppp/2n2n2/q5B1/8/2PQ4/PPB2PPP/R4RK1 w - - 0 1",
    what: "Son las jugadas que limitan las respuestas del rival. Míralas siempre las primeras y en ese orden: jaques, capturas y amenazas. Primero las tuyas y después las suyas.",
    spot: "En cada jugada, sin excepción. Con práctica son unos segundos.",
    demo: ["Bxf6 | Jaques: la dama en h7, pero el caballo la captura. Capturas: esta quita justo a ese caballo.", "gxf6 | El negro recupera la pieza.", "Qxh7# | Y el jaque que antes fallaba ahora es mate."],
    mistake: "Buscar primero la jugada bonita o tranquila y no ver el golpe de una jugada.",
    ask: [
      find("6k1/5ppp/8/8/8/8/1q3PPP/3QR1K1 w - - 0 1", "Repasa los jaques. Uno gana.", "Qd8# Re8#", "El primer paso de la lista ya daba mate."),
      pick("¿Qué miras justo antes de soltar tu pieza?", ["Los jaques y capturas que tendrá el rival", "El reloj", "Si la jugada es bonita"], "Es el filtro que más errores graves evita."),
    ],
  }),
  lesson("calculo", "amenaza-rival", "¿Qué quiere el rival?", {
    level: 1, theme: "hanging", side: "b", fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
    what: "Cada jugada rival tiene un motivo. Antes de pensar en tu plan, averigua qué haría si pudiera mover dos veces seguidas. Esa es su amenaza.",
    spot: "Pregúntate siempre: ¿qué ataca ahora que antes no atacaba? ¿Qué línea se ha abierto?",
    demo: ["Nf3 | ¿Qué quiere? Capturar en e5.", "Nc6 | Lo defiendes desarrollando.", "Bb5 | ¿Y ahora? Presiona al defensor de e5.", "a6 | Preguntas al alfil qué quiere hacer.", "Bxc6 | Cambia al defensor.", "dxc6 | Recapturas. ¿Se puede perder e5? Si captura, tu dama va a d4 y lo recuperas."],
    mistake: "Pensar solo en lo propio. La mayoría de las piezas colgadas vienen de aquí.",
    ask: [
      find("r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3", "¿Qué amenaza el blanco? Respóndele.", "g6 Qe7 Qf6", "Amenazaba mate en f7."),
      pick("El rival mueve una pieza y no entiendes por qué. ¿Qué haces?", ["Buscar qué línea ha abierto o qué ataca ahora", "Ignorarla y seguir con tu plan", "Copiar su jugada"], "Una jugada rara a veces es un error, pero compruébalo."),
    ],
  }),
  lesson("calculo", "candidatas", "Jugadas candidatas", {
    level: 2, theme: "calculation", fen: "r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 1",
    what: "Elige dos o tres jugadas razonables antes de calcular ninguna. Luego mira cada una hasta el final y compáralas. Si te lanzas con la primera, no sabrás lo que te has perdido.",
    spot: "Cuando la posición no te obliga a nada y dudas.",
    demo: ["Rc1 | Aquí las candidatas eran torre a c1, dama a e2 y a3. Eliges la que mejora la peor pieza.", "a6 | El negro hace una jugada útil."],
    mistake: "Calcular tres veces la misma línea porque te gusta y no mirar las demás.",
    ask: [
      pick("Encuentras una buena jugada. ¿Qué haces?", ["Buscar si hay otra mejor", "Jugarla al momento", "Ofrecer tablas"], "Un minuto de comparación vale más que diez de arrepentimiento."),
      pick("¿Cuántas candidatas conviene comparar normalmente?", ["Dos o tres", "Todas las legales", "Una"], "Suficientes para elegir sin perderte."),
    ],
  }),
  lesson("calculo", "visualizar", "Calcular sin mover las piezas", {
    level: 2, theme: "calculation", fen: "1r1q2k1/5ppp/8/3b4/6Q1/8/5PPP/1R1R2K1 w - - 0 1",
    what: "Imagina la posición después de cada jugada y dila en voz baja: captura, captura, captura. Al terminar, para y evalúa: ¿quién tiene más material?, ¿quién está en peligro?",
    spot: "Empieza por líneas de tres jugadas con capturas. Son las más fáciles de ver.",
    demo: ["Rxb8 | Intenta ver las dos siguientes antes de avanzar.", "Qxb8 | ¿Qué ha dejado de estar defendido?", "Rxd5 | El alfil. Si lo viste antes, has calculado tres jugadas."],
    mistake: "Dejar en su sitio una pieza que ya se había movido. Repasa dónde está cada una.",
    ask: [
      pick("Sin mover: torre captura en d8, el rey captura. ¿Quién tiene ventaja?", ["El blanco, con un caballo de más", "El negro", "Están igualados"], "Se van las dos torres y queda el caballo.", "3r4/pp2kpp1/7p/8/8/2N5/PP3PPP/3R2K1 w - - 0 1"),
      pick("Sin mover: dama captura en d8, torre captura, torre captura. ¿Qué ha pasado?", ["Es mate", "El blanco pierde la dama", "Tablas"], "La última captura da jaque en el pasillo y el rey no tiene salida.", "r2r2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1"),
    ],
  }),
];

const PAWNS = [
  lesson("peones", "doblados", "Peones doblados", {
    level: 2, theme: "positional",
    what: "Dos peones del mismo color en una columna. No se defienden entre sí y avanzan mal, pero a cambio abren una columna y a veces dan la pareja de alfiles.",
    spot: "Aparecen al recapturar con un peón.",
    demo: ["e4 | Española del cambio.", "e5 | Centro.", "Nf3 | Ataca e5.", "Nc6 | Defiende.", "Bb5 | Presiona.", "a6 | Pregunta.", "Bxc6 | El blanco entrega el alfil para doblar peones.", "dxc6 | Peones doblados en c. A cambio, el negro tiene dos alfiles y la columna d."],
    mistake: "Creer que siempre son malos. Si hay compensación, no importan.",
    defend: "Usa la columna abierta y cambia el peón doblado cuando puedas.",
    ask: [
      pick("¿Cuándo pesan más los peones doblados?", ["En el final", "En la apertura", "Cuando hay ataque"], "Sin piezas, la mayoría de peones con uno doblado no consigue crear un pasado."),
      pick("¿Qué suele ganar quien acepta doblar sus peones?", ["Una columna abierta", "Un peón más", "Un enroque más seguro"], "Las torres la aprovechan."),
    ],
  }),
  lesson("peones", "retrasado", "Peón retrasado y casilla débil", {
    level: 2, theme: "positional",
    what: "Un peón retrasado se ha quedado por detrás de sus vecinos y no puede avanzar sin perderse. La casilla de delante es un regalo para las piezas rivales.",
    spot: "Un peón en columna semiabierta que ningún otro puede defender.",
    demo: ["e4 | Siciliana Sveshnikov.", "c5 | Contra el centro.", "Nf3 | Desarrollo.", "Nc6 | Desarrollo.", "d4 | Abres.", "cxd4 | Cambio.", "Nxd4 | Caballo centralizado.", "Nf6 | Ataca e4.", "Nc3 | Defiendes.", "e5 | Echa al caballo, pero deja débil la casilla d5.", "Ndb5 | Apunta a d6.", "d6 | El peón de d6 queda retrasado y d5 es tuya para siempre."],
    mistake: "Capturar el peón débil con prisa. Primero ocupa la casilla de delante: así no podrá avanzar.",
    defend: "Cambia las piezas que quieren ocupar esa casilla y busca el avance que libera al peón.",
    ask: [
      pick("¿Qué casilla débil tiene el negro?", ["d5", "e6", "b5"], "Ningún peón negro puede ya defenderla.", "r1bqkb1r/pp3ppp/2np1n2/1N2p3/4P3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 7"),
      pick("¿Qué pieza es ideal para bloquear?", ["El caballo", "La dama", "La torre"], "Desde ahí salta por encima del peón y no le importa tenerlo delante."),
    ],
  }),
  lesson("peones", "cadena", "La cadena de peones", {
    level: 2, theme: "positional",
    what: "Peones en diagonal que se defienden uno a otro. El más atrasado es la base: si cae, cae toda la cadena. Por eso se ataca por ahí.",
    spot: "Centro cerrado, como en la Defensa Francesa. La cadena apunta al flanco donde tienes más espacio.",
    demo: ["e4 | Francesa del avance.", "e6 | Prepara d5.", "d4 | Centro.", "d5 | Lo discute.", "e5 | Cadena blanca d4 y e5; cadena negra d5, e6 y f7.", "c5 | El negro ataca la base: d4.", "c3 | La refuerzas. Ahora la base es b2.", "Nc6 | Más presión.", "Nf3 | Más defensa. Toda la lucha gira en torno a d4."],
    mistake: "Atacar la cabeza de la cadena, que es la que mejor defendida está.",
    ask: [
      pick("Cadena blanca en d4 y e5. ¿Dónde ataca el negro?", ["En d4", "En e5"], "La base sostiene a la otra.", "rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3"),
      find("rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3", "Juega con negras y ataca la base.", "c5", "La jugada típica de la Francesa."),
    ],
  }),
  lesson("peones", "minorias", "El ataque de minorías", {
    level: 3, theme: "positional",
    what: "Avanzas dos peones contra tres para que, al cambiarse, al rival le quede uno débil. No buscas crear un peón pasado tuyo, sino una debilidad suya.",
    spot: "Estructura Carlsbad, del Gambito de Dama con cambio en d5: tú tienes a y b, y él a, b y c.",
    demo: ["d4 | Gambito de Dama.", "d5 | Centro.", "c4 | Presionas d5.", "e6 | Lo sostiene.", "Nc3 | Más presión.", "Nf6 | Más defensa.", "cxd5 | El cambio que crea la estructura.", "exd5 | El negro tiene tres peones en el flanco de dama y tú dos.", "Bg5 | Clavas el caballo.", "Be7 | Deshace la clavada.", "e3 | Abres paso al alfil. El plan vendrá luego: torre a b1, b4 y b5."],
    mistake: "Lanzarlo sin apoyo. Prepáralo con la torre en b1.",
    defend: "El negro contraataca en el flanco de rey o pone un caballo en e4 o c4.",
    ask: [
      pick("¿Qué buscas con b4 y b5?", ["Dejar un peón negro débil en c6", "Coronar el peón de b", "Dar mate"], "Tras el cambio en c6, ese peón se queda solo en una columna semiabierta."),
      pick("¿Qué pieza prepara el avance?", ["La torre en b1", "El rey", "El alfil en h4"], "Apoya al peón durante todo el camino."),
    ],
  }),
  lesson("peones", "islas", "Islas y mayorías", {
    level: 2, theme: "endgame",
    what: "Una isla es un grupo de peones separado de los demás por una columna sin peones propios. Cuantas menos islas, menos hay que defender. Una mayoría es tener más peones que el rival en un flanco: de ahí sale el peón pasado.",
    spot: "Al entrar en un final, cuenta islas y mayorías antes que nada.",
    mistake: "Avanzar primero el peón que tiene un rival enfrente. En una mayoría avanza antes el que no lo tiene.",
    ask: [
      pick("¿Cuántas islas de peones tiene el blanco?", ["Tres", "Dos", "Cuatro"], "a2; c3 y d4; f2, g2 y h2.", "6k1/pp3ppp/4p3/8/3P4/2P5/P4PPP/6K1 w - - 0 1"),
      pick("El blanco tiene mayoría a la izquierda. ¿Qué peón avanza primero?", ["El de c, que no tiene rival enfrente", "El de b", "El de a"], "Así se crea un pasado sin que lo bloqueen.", "6k1/pp3ppp/8/8/8/8/PPP2PP1/6K1 w - - 0 1"),
    ],
  }),
];

const PROPHYLAXIS = [
  lesson("profilaxis", "prevenir", "Prevenir antes que curar", {
    level: 2, theme: "back_rank", fen: "3r2k1/pp3ppp/8/8/8/8/PPR2PPP/6K1 w - - 0 1",
    what: "La profilaxis es adivinar el plan del rival y quitárselo antes de que empiece. Suele ser una jugada pequeña que ahorra muchos problemas.",
    spot: "Cuando no hayas encontrado nada urgente, pregunta: si le tocara a él, ¿qué me molestaría más?",
    demo: ["h3 | Si le tocara al negro, daría mate en d1. Una casilla de escape lo resuelve para el resto de la partida.", "Rd1+ | El jaque ya no hace daño.", "Kh2 | El rey está cómodo."],
    mistake: "Hacer jugadas de seguridad sin motivo. Prevenir es responder a un plan concreto.",
    ask: [
      find("3r2k1/pp3ppp/8/8/8/8/PPR2PPP/6K1 w - - 0 1", "¿Qué quiere el negro? Quítaselo.", "h3 g3 Kf1", "La amenaza era mate en la primera fila."),
      pick("¿Cuál es la pregunta de la profilaxis?", ["¿Qué haría el rival si le tocara?", "¿Qué pieza vale más?", "¿Cuánto tiempo me queda?"], "Si conoces su plan, puedes pararlo o adelantarte."),
    ],
  }),
  lesson("profilaxis", "casillas-debiles", "Casillas débiles", {
    level: 2, theme: "king_safety", fen: "r1bq1rk1/ppp2p1p/2n2np1/3p4/3P4/2PQ1N2/PP1N1PPP/R1B1R1K1 w - - 0 1",
    what: "Una casilla es débil cuando ningún peón puede ya defenderla. Los peones no retroceden: cada avance deja un hueco detrás.",
    spot: "Peón de g avanzado y sin el alfil que cubría las casillas negras: f6 y h6 quedan abiertas.",
    demo: ["Nf1 | El caballo abre paso al alfil de c1 hacia las casillas débiles.", "Bf5 | El negro activa su alfil.", "Qd1 | La dama se aparta y el alfil irá a g5 o h6."],
    mistake: "Cambiar el alfil que defiende las casillas de tu enroque.",
    defend: "Conserva el alfil del color débil o tapa los huecos con piezas.",
    ask: [
      pick("El negro ha jugado g6 y ya no tiene su alfil de casillas negras. ¿Qué casillas son débiles?", ["f6 y h6", "f7 y h7", "e8 y d8"], "Eran las que cubría el peón de g7.", "r1bq1rk1/ppp2p1p/2n2np1/3p4/3P4/2PQ1N2/PP1N1PPP/R1B1R1K1 w - - 0 1"),
      pick("¿Qué pieza tuya las aprovecha mejor?", ["El alfil de casillas negras", "El alfil de casillas blancas", "El rey"], "Nadie puede oponérsele en ese color."),
    ],
  }),
];

const COMPETITION = [
  lesson("competicion", "reloj", "El reloj es una pieza más", {
    level: 1,
    what: "Reparte el tiempo: poco en la apertura que conoces, más en el momento en que la partida se decide. Si gastas la mitad del reloj en las diez primeras jugadas, el final lo jugarás a ciegas.",
    spot: "Para y piensa cuando haya una captura posible, un cambio de damas o una entrega. En el resto, juega con ritmo.",
    mistake: "Jugar deprisa porque el rival lo hace. Su reloj es problema suyo.",
    ask: [
      pick("¿Dónde merece la pena gastar tiempo?", ["Cuando un cambio decide el tipo de final", "En una recaptura obligada", "En la primera jugada"], "Es una decisión que no se puede deshacer."),
      pick("Te queda poco tiempo y vas igualado. ¿Qué buscas?", ["Jugadas sencillas y seguras", "La jugada perfecta", "Complicarlo todo"], "Con poco reloj, la jugada buena de ahora vale más que la perfecta de mañana."),
    ],
  }),
  lesson("competicion", "tras-error", "Después de un error", {
    level: 1,
    what: "El error que pierde la partida suele ser el segundo. Tras el primero, uno juega enfadado o con prisa por arreglarlo. Párate, respira y mira el tablero como si acabaras de llegar.",
    spot: "Si notas que quieres mover ya, es la señal de que debes esperar.",
    mistake: "Buscar un ataque desesperado para compensar. Casi siempre empeora las cosas.",
    ask: [
      pick("Acabas de perder un peón. ¿Qué haces primero?", ["Evaluar la posición de nuevo, con calma", "Atacar como sea", "Rendirte"], "Un peón menos se defiende muchas veces. Dos errores seguidos, casi nunca."),
      pick("Has perdido dos partidas seguidas y sigues enfadado. ¿Qué conviene?", ["Descansar o repasar una de ellas", "Jugar otra enseguida para recuperar", "Bajar el tiempo de juego"], "En ese estado se repiten los mismos fallos."),
    ],
  }),
  lesson("competicion", "con-desventaja", "Jugar con desventaja", {
    level: 2, theme: "endgame", fen: "6k1/6p1/8/7Q/8/8/1qr3PP/7K w - - 0 1",
    what: "Vas perdiendo, así que ponlo difícil: conserva las damas, crea amenazas y busca recursos de tablas como el perpetuo o el ahogado. El rival tiene que acertar en cada jugada.",
    spot: "Rey rival abierto y tu dama cerca: mira si hay jaques sin fin.",
    demo: ["Qe8+ | Con una torre menos, el jaque perpetuo salva la partida.", "Kh7 | Obligado.", "Qh5+ | Sin descanso.", "Kg8 | Y vuelta a empezar."],
    mistake: "Cambiar piezas por inercia. Con menos material en el tablero, su ventaja crece.",
    ask: [
      find("6k1/6p1/8/7Q/8/8/1qr3PP/7K w - - 0 1", "Encuentra el recurso.", "Qe8+", "Jaque perpetuo."),
      pick("Vas perdiendo. ¿Qué cambio aceptas con gusto?", ["Peones", "Damas", "Torres"], "Con pocos peones, la ventaja rival puede no bastar."),
    ],
  }),
  lesson("competicion", "analizar", "Aprender de una partida", {
    level: 1,
    what: "Primero repásala sin motor: ¿dónde dudaste?, ¿qué no viste? Después compara con el análisis. Lo que se aprende es la diferencia entre lo que pensabas y lo que había.",
    spot: "Empieza por tus derrotas y quédate con una sola lección de cada una.",
    mistake: "Mirar solo la barra de evaluación y pasar a la siguiente partida.",
    ask: [
      pick("¿Qué te enseña más?", ["Entender por qué fallaste en una posición", "Ver tu porcentaje de precisión", "Contar tus victorias"], "El porqué es lo que evita repetirlo."),
      pick("También has ganado partidas. ¿Las repasas?", ["Sí: suelen esconder errores que el rival no castigó", "No hace falta"], "Un rival mejor los habría aprovechado."),
    ],
  }),
];

const HISTORY = [
  lesson("historia", "partida-opera", "Morphy: la partida de la ópera", {
    level: 1, history: true, theme: "opening",
    what: "París, 1858. Paul Morphy, de Nueva Orleans, juega en un palco contra el duque de Brunswick y el conde Isouard. En 17 jugadas enseña lo que vale el desarrollo.",
    spot: "Cuenta las piezas fuera en la jugada 9: Morphy tiene casi todas y sus rivales, la dama y poco más.",
    demo: ["e4 | Morphy lleva las blancas.", "e5", "Nf3", "d6 | Defensa Philidor.", "d4 | Abre el centro enseguida.", "Bg4 | Clava el caballo, pero demasiado pronto.", "dxe5", "Bxf3 | Tiene que cambiar para no perder un peón.", "Qxf3", "dxe5", "Bc4 | Amenaza mate en f7.", "Nf6", "Qb3 | Doble ataque: f7 y b7.", "Qe7", "Nc3 | Podía ganar el peón de b7, pero prefiere desarrollar.", "c6", "Bg5 | Todas sus piezas menores están fuera.", "b5", "Nxb5 | Entrega el caballo para abrir líneas hacia el rey.", "cxb5", "Bxb5+", "Nbd7", "O-O-O | Enroca y mete la torre en juego a la vez.", "Rd8", "Rxd7 | Elimina al defensor.", "Rxd7", "Rd1 | Llega la última pieza. La torre de d7 está clavada.", "Qe6", "Bxd7+", "Nxd7", "Qb8+ | Entrega la dama para desviar al caballo.", "Nxb8", "Rd8# | Mate con torre y alfil."],
    mistake: "La lección no es el sacrificio final: es que todas las piezas blancas participaron.",
    ask: [
      find("4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16", "Encuentra el remate de Morphy.", "Qb8+", "El caballo tiene que capturar y deja libre d8."),
      pick("¿Qué hizo Morphy en lugar de capturar un peón?", ["Desarrollar otra pieza", "Cambiar damas", "Enrocar corto"], "Un tiempo valía más que un peón."),
    ],
  }),
  lesson("historia", "inmortal", "Anderssen: la Inmortal", {
    level: 2, history: true, theme: "mate",
    what: "Londres, 1851. Adolf Anderssen contra Lionel Kieseritzky, una partida amistosa. Anderssen entrega un alfil, las dos torres y la dama, y da mate con tres piezas menores.",
    spot: "Es el estilo romántico: atacar valía más que contar material. Hoy el negro se defendería mejor, y aun así sigue siendo preciosa.",
    demo: ["e4", "e5", "f4 | Gambito de Rey, la apertura favorita de la época.", "exf4", "Bc4", "Qh4+", "Kf1 | Pierde el enroque a cambio de tiempo.", "b5", "Bxb5", "Nf6", "Nf3", "Qh6", "d3", "Nh5", "Nh4", "Qg5", "Nf5", "c6", "g4", "Nf6", "Rg1 | Entrega el alfil de b5.", "cxb5", "h4", "Qg6", "h5", "Qg5", "Qf3 | Amenaza atrapar a la dama.", "Ng8", "Bxf4", "Qf6", "Nc3", "Bc5", "Nd5 | Todas las piezas hacia el rey.", "Qxb2", "Bd6 | Ofrece las dos torres.", "Bxg1", "e5 | Corta el regreso de la dama.", "Qxa1+", "Ke2", "Na6", "Nxg7+", "Kd8", "Qf6+ | Y ahora la dama.", "Nxf6", "Be7# | Mate con alfil y dos caballos."],
    mistake: "El negro capturó todo y dejó sus piezas en casa.",
    ask: [
      find("r1bk2nr/p2p1pNp/n2B4/1p1NP2P/6P1/3P1Q2/P1P1K3/q5b1 w - - 1 22", "Remata como Anderssen.", "Qf6+", "El caballo captura y abandona e7."),
      pick("¿Cuántas piezas blancas dieron el mate?", ["Tres menores", "La dama y una torre", "Las dos torres"], "Un alfil y dos caballos."),
    ],
  }),
  lesson("historia", "dos-alfiles-lasker", "Lasker: los dos alfiles", {
    level: 3, history: true, theme: "king_safety",
    what: "Ámsterdam, 1889. Emanuel Lasker, que sería campeón del mundo 27 años, entrega los dos alfiles contra el enroque de Bauer. La idea se repite desde entonces.",
    spot: "Dos alfiles apuntando al enroque, una dama que llega a h5 y una torre que puede subir a la tercera fila.",
    demo: ["f4 | Apertura Bird.", "d5", "e3", "Nf6", "b3 | El segundo alfil irá a la gran diagonal.", "e6", "Bb2", "Be7", "Bd3", "b6", "Nf3", "Bb7", "Nc3", "Nbd7", "O-O", "O-O", "Ne2 | El caballo viaja hacia el flanco de rey.", "c5", "Ng3", "Qc7", "Ne5", "Nxe5", "Bxe5", "Qc6", "Qe2", "a6", "Nh5 | Quiere cambiar al defensor.", "Nxh5", "Bxh7+ | Primer alfil.", "Kxh7", "Qxh5+", "Kg8", "Bxg7 | Segundo alfil. El rey queda desnudo.", "Kxg7", "Qg4+", "Kh7", "Rf3 | La torre sube y amenaza mate.", "e5", "Rh3+", "Qh6", "Rxh6+", "Kxh6", "Qd7 | El detalle final: doble ataque a los dos alfiles.", "Bf6", "Qxb7 | Con dama y peones contra dos torres y alfil, Lasker ganó."],
    mistake: "Sin la torre en la tercera fila, el ataque no llega. Cuenta los refuerzos antes de entregar.",
    ask: [
      find("r4rk1/1b2bpp1/ppq1p3/2ppB2Q/5P2/1P2P3/P1PP2PP/R4RK1 w - - 0 17", "¿Cómo siguió Lasker?", "Bxg7", "El segundo alfil quita la última defensa."),
      pick("¿Qué pieza decide después de los dos sacrificios?", ["La torre que sube a f3 y h3", "El caballo", "El rey"], "Dama sola no basta."),
    ],
  }),
  lesson("historia", "partida-siglo", "Fischer: la partida del siglo", {
    level: 3, side: "b", history: true, theme: "fork",
    what: "Nueva York, 1956. Bobby Fischer tiene 13 años y juega con negras contra Donald Byrne, uno de los mejores de Estados Unidos. En la jugada 17 entrega la dama.",
    spot: "El rey blanco está sin enrocar en f1. Todo el ataque nace de ahí.",
    demo: ["Nf3 | Byrne lleva las blancas.", "Nf6", "c4", "g6", "Nc3", "Bg7", "d4", "O-O | Fischer enroca pronto. Su rival no lo hará.", "Bf4", "d5", "Qb3", "dxc4", "Qxc4", "c6", "e4", "Nbd7", "Rd1", "Nb6", "Qc5", "Bg4", "Bg5 | Mueve dos veces el mismo alfil: pierde un tiempo.", "Na4 | Sorpresa. Si captura, el caballo de e4 lo cambia todo.", "Qa3", "Nxc3", "bxc3", "Nxe4 | Abre la columna e hacia el rey.", "Bxe7", "Qb6", "Bc4", "Nxc3", "Bc5", "Rfe8+", "Kf1", "Be6 | La jugada del siglo: deja la dama.", "Bxb6", "Bxc4+ | Empieza el molino: jaques a la descubierta.", "Kg1", "Ne2+", "Kf1", "Nxd4+", "Kg1", "Ne2+", "Kf1", "Nc3+", "Kg1", "axb6 | Ha recogido torre, alfiles y peones a cambio de la dama."],
    mistake: "Byrne dejó el rey en el centro. Ninguna ventaja compensa eso contra un rival desarrollado.",
    ask: [
      find("r3r1k1/pp3pbp/1qp3p1/2B5/2BP2b1/Q1n2N2/P4PPP/3R1K1R b - - 3 17", "Juega con negras la jugada de Fischer.", "Be6", "Si el blanco captura la dama, los jaques a la descubierta lo recuperan todo."),
      pick("¿Qué es el «molino»?", ["Una serie de jaques a la descubierta que captura piezas", "Un tipo de enroque", "Doblar torres"], "Una pieza da jaque al apartarse la otra, una y otra vez."),
    ],
  }),
];

export const CONCEPTS: ConceptLesson[] = [
  ...FUNDAMENTALS, ...TACTICS, ...PATTERNS, ...STRATEGY, ...OPENING_IDEAS, ...MIDDLE, ...ENDINGS, ...CALCULATION, ...PAWNS, ...PROPHYLAXIS, ...COMPETITION, ...HISTORY,
];
