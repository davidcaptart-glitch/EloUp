import { CONCEPTS } from "./concepts";
import { FAMOUS } from "./famous";
import type { Color, ThemeId } from "./types";

// Theory. Every line and every position is checked by the engine in
// tests/academy.test.ts, so nothing here may contradict it.

export interface OpeningLesson {
  kind: "opening";
  id: string;
  name: string;
  /** Side I learn to play. White lines end with a black move and vice versa. */
  side: Color;
  /** Part of the name stored in games, to count how often I play it. */
  match: string;
  idea: string;
  /** SAN and what the move is for. */
  moves: [san: string, note: string][];
  plan: string[];
}

export interface MotifLesson {
  kind: "motif";
  id: string;
  name: string;
  group: "tactics" | "mates";
  theme: ThemeId;
  what: string;
  steps: string[];
  fen: string;
  /** SAN, starting with the move to find. */
  line: string[];
  task: string;
}

export interface PlayLesson {
  kind: "play";
  id: string;
  name: string;
  group: "strategy" | "basic" | "theory";
  theme: ThemeId;
  what: string;
  steps: string[];
  fen: string;
  goal: "win" | "draw" | "free";
  task: string;
}

export type Question =
  | { kind: "move"; fen: string; ask: string; answers: string[]; why: string }
  | { kind: "pick"; fen?: string; ask: string; options: string[]; why: string };

/** Answers that cost less than this are as good as the expected one. */
export const ACCEPT_LOSS = 7;

/** An idea: explained, shown move by move, tried out and then asked about. */
export interface ConceptLesson {
  kind: "concept";
  id: string;
  name: string;
  area: AreaId;
  level: 1 | 2 | 3;
  side: Color;
  what: string;
  /** How to recognise it. */
  spot: string;
  demo?: { fen?: string; moves: { san: string; note: string; wrong: boolean }[] };
  mistake: string;
  defend?: string;
  practice: Question[];
  /** Errors in my games that this lesson helps with. */
  theme?: ThemeId;
  /** A real game: its moves are facts, not advice. */
  history?: boolean;
}

export type AcademyLesson = OpeningLesson | MotifLesson | PlayLesson | ConceptLesson;

export const OPENINGS: OpeningLesson[] = [
  {
    kind: "opening", id: "italiana", name: "Apertura Italiana", side: "w", match: "Apertura Italiana",
    idea: "Desarrollo rápido y un alfil que apunta a f7, la casilla más débil del negro. Es la mejor apertura para empezar.",
    moves: [
      ["e4", "Ocupas el centro y abres paso al alfil y a la dama."],
      ["e5", "El negro responde en espejo y reclama su parte del centro."],
      ["Nf3", "Desarrollas atacando: el peón de e5 queda amenazado."],
      ["Nc6", "Defiende el peón con una pieza que ya quería salir."],
      ["Bc4", "La jugada que da nombre a la Italiana. El alfil mira a f7, defendido solo por el rey."],
      ["Bc5", "El negro hace lo mismo: es el Giuoco Piano, «juego tranquilo»."],
      ["c3", "Preparas d4 para levantar un centro de peones."],
      ["Nf6", "Desarrolla y ataca e4."],
      ["d3", "Defiendes e4 con calma. Es el Giuoco Pianissimo, lo más jugado hoy."],
      ["d6", "Sostiene e5 y abre paso al alfil de c8."],
      ["O-O", "Rey a salvo y torre hacia el centro."],
      ["O-O", "El negro también enroca. Empieza el medio juego."],
    ],
    plan: ["Lleva el caballo de b1 por d2 y f1 hasta g3.", "Pon la torre en e1 y prepara d4.", "Haz sitio al alfil con a4 o h3 cuando haga falta."],
  },
  {
    kind: "opening", id: "espanola", name: "Apertura Española", side: "w", match: "Apertura Española",
    idea: "Presionas al caballo que defiende e5. También se llama Ruy López, por el clérigo español que la estudió en 1561.",
    moves: [
      ["e4", "Centro y líneas abiertas."],
      ["e5", "El negro se planta en el centro."],
      ["Nf3", "Ataca e5."],
      ["Nc6", "Lo defiende."],
      ["Bb5", "La Española: en vez de atacar el peón, presionas a su defensor."],
      ["a6", "Defensa Morphy: pregunta al alfil qué quiere hacer."],
      ["Ba4", "Mantienes la presión. Capturar en c6 es la variante del cambio."],
      ["Nf6", "Desarrolla y ataca e4."],
      ["O-O", "Puedes enrocar: si el negro toma e4, recuperas el peón con ventaja de desarrollo."],
      ["Be7", "Española cerrada: prepara el enroque."],
      ["Re1", "Ahora sí defiendes e4, y amenazas ganar e5."],
      ["b5", "Echa al alfil para que deje de presionar."],
      ["Bb3", "El alfil apunta otra vez a f7."],
      ["d6", "Refuerza e5."],
      ["c3", "Preparas d4 y das una casilla de retirada al alfil."],
      ["O-O", "Posición base de la Española cerrada."],
    ],
    plan: ["Juega h3 para impedir ...Ag4 y luego d4.", "Lleva el caballo de b1 por d2 y f1 a g3.", "Juegas a largo plazo: más espacio y presión en el flanco de rey."],
  },
  {
    kind: "opening", id: "escocesa", name: "Apertura Escocesa", side: "w", match: "Apertura Escocesa",
    idea: "Abres el centro en la tercera jugada. Partidas directas y con pocas líneas que memorizar.",
    moves: [
      ["e4", "Centro."],
      ["e5", "Centro."],
      ["Nf3", "Ataca e5."],
      ["Nc6", "Lo defiende."],
      ["d4", "La Escocesa: rompes el centro ya."],
      ["exd4", "Casi obligado: mantener la tensión es incómodo."],
      ["Nxd4", "Tienes un caballo fuerte en el centro."],
      ["Nf6", "Ataca e4."],
      ["Nxc6", "Variante Mieses: cambias antes de que te ganen tiempos."],
      ["bxc6", "Se captura hacia el centro."],
      ["Bd3", "Defiendes e4 y preparas el enroque."],
      ["d5", "El negro golpea en el centro."],
      ["exd5", "Abres líneas."],
      ["cxd5", "El negro tiene centro; tú, piezas activas."],
      ["O-O", "Rey seguro."],
      ["Be7", "Listo para enrocar."],
    ],
    plan: ["Presiona el centro negro con c4.", "Usa las columnas abiertas para las torres.", "El caballo de b1 va a c3 y el alfil a g5."],
  },
  {
    kind: "opening", id: "gambito-dama", name: "Gambito de Dama", side: "w", match: "Gambito de Dama rehusado",
    idea: "Ofreces el peón de c4 para desviar el de d5 y quedarte con el centro. No es un sacrificio de verdad: el peón se recupera.",
    moves: [
      ["d4", "Centro, con el peón ya defendido por la dama."],
      ["d5", "El negro impide e4."],
      ["c4", "El Gambito de Dama: atacas d5 desde el lado."],
      ["e6", "Gambito rehusado: sostiene d5, a cambio de encerrar al alfil de c8."],
      ["Nc3", "Más presión sobre d5."],
      ["Nf6", "Defiende d5 desarrollando."],
      ["Bg5", "Clavas al caballo que defiende d5."],
      ["Be7", "Rompe la clavada."],
      ["e3", "Abres paso al alfil de f1. El otro alfil ya está fuera."],
      ["O-O", "Rey seguro."],
      ["Nf3", "Completas el desarrollo del flanco de rey."],
      ["h6", "Pregunta al alfil: retíralo a h4 para mantener la presión."],
    ],
    plan: ["Desarrolla con Ad3 y enroca.", "Pon una torre en c1: la columna c se abrirá.", "Tras cambiar en d5, avanza b4 y b5: es el ataque de minorías."],
  },
  {
    kind: "opening", id: "londres", name: "Sistema Londres", side: "w", match: "London System",
    idea: "Las mismas jugadas contra casi todo. Una estructura sólida y fácil de recordar.",
    moves: [
      ["d4", "Centro."],
      ["d5", "Centro."],
      ["Bf4", "El Londres: el alfil sale antes de cerrarle la puerta con e3."],
      ["Nf6", "Desarrollo natural."],
      ["e3", "Sostienes d4 y abres paso al otro alfil."],
      ["c5", "El negro golpea tu centro."],
      ["c3", "Formas la pirámide c3, d4 y e3, muy difícil de romper."],
      ["Nc6", "Más presión sobre d4."],
      ["Nd2", "El caballo va a d2 para no tapar el peón de c3."],
      ["e6", "Sostiene d5."],
      ["Ngf3", "El otro caballo a su sitio, con la vista en e5."],
      ["Bd6", "Ofrece cambiar tu alfil bueno."],
      ["Bg3", "Lo mantienes. Si captura, la columna h se abre para tu torre."],
      ["O-O", "Rey negro en su flanco: ya sabes dónde atacar."],
    ],
    plan: ["Coloca el alfil en d3, apuntando a h7.", "Salta con el caballo a e5.", "Con el caballo en e5, f4 y la dama hacia h5 atacan al rey."],
  },
  {
    kind: "opening", id: "siciliana", name: "Defensa Siciliana Najdorf", side: "b", match: "Defensa Siciliana",
    idea: "Luchas por el centro desde el costado y juegas a ganar con negras. La Najdorf fue la favorita de Fischer y Kaspárov.",
    moves: [
      ["e4", "El blanco ocupa el centro."],
      ["c5", "La Siciliana: impides un centro cómodo con d4 sin copiar al rival."],
      ["Nf3", "Prepara d4."],
      ["d6", "Controlas e5 y abres paso al alfil."],
      ["d4", "Abre el centro."],
      ["cxd4", "Cambias un peón lateral por uno central: buen negocio a largo plazo."],
      ["Nxd4", "El blanco tiene más desarrollo."],
      ["Nf6", "Atacas e4 y obligas a defenderlo."],
      ["Nc3", "Defiende e4."],
      ["a6", "La Najdorf: impides Cb5 y Ab5, y preparas ...b5."],
      ["Be2", "Línea tranquila."],
      ["e5", "Ganas espacio y echas al caballo."],
      ["Nb3", "Se retira."],
      ["Be7", "Preparas el enroque."],
      ["O-O", "Rey seguro."],
      ["O-O", "Tú también."],
      ["Be3", "El blanco termina su desarrollo."],
    ],
    plan: ["Usa la columna c, que está semiabierta para tu torre.", "Desarrolla el alfil a e6 y el caballo a d7.", "Busca la ruptura ...d5: si sale bien, igualas o mejor."],
  },
  {
    kind: "opening", id: "francesa", name: "Defensa Francesa", side: "b", match: "Defensa Francesa",
    idea: "Dejas que el blanco avance y luego atacas la base de su cadena de peones.",
    moves: [
      ["e4", "Centro blanco."],
      ["e6", "La Francesa: preparas ...d5 con apoyo."],
      ["d4", "El blanco toma todo el centro."],
      ["d5", "Lo desafías."],
      ["e5", "Variante del avance: gana espacio y cierra el centro."],
      ["c5", "La regla de oro: ataca la cadena de peones por la base, d4."],
      ["c3", "Sostiene d4."],
      ["Nc6", "Más presión sobre d4."],
      ["Nf3", "Otro defensor."],
      ["Qb6", "Tercera pieza contra d4, y además miras a b2."],
      ["Be2", "Desarrollo."],
      ["cxd4", "Cambias para fijar la debilidad de d4."],
      ["cxd4", "Ahora d4 no tiene ningún peón que lo defienda."],
      ["Nh6", "El caballo va a f5 a atacar d4 otra vez."],
      ["Nc3", "El blanco completa su desarrollo."],
    ],
    plan: ["Lleva el caballo a f5: d4 es el objetivo.", "Tu alfil de c8 es la pieza mala: búscale salida por d7 y b5.", "Rompe con ...f6 cuando estés desarrollado."],
  },
  {
    kind: "opening", id: "caro-kann", name: "Defensa Caro-Kann", side: "b", match: "Defensa Caro-Kann",
    idea: "Tan sólida como la Francesa, pero con el alfil de c8 fuera de la cadena de peones.",
    moves: [
      ["e4", "Centro blanco."],
      ["c6", "La Caro-Kann: preparas ...d5 sin encerrar al alfil."],
      ["d4", "Centro completo."],
      ["d5", "Lo desafías."],
      ["Nc3", "Defiende e4."],
      ["dxe4", "Cambias para dar aire a tus piezas."],
      ["Nxe4", "Caballo centralizado."],
      ["Bf5", "Variante clásica: sales con el alfil ganando un tiempo."],
      ["Ng3", "Ataca el alfil."],
      ["Bg6", "Se retira a una diagonal buena."],
      ["h4", "Amenaza encerrarlo con h5."],
      ["h6", "Le haces una casilla en h7."],
      ["Nf3", "Desarrolla y mira a e5."],
      ["Nd7", "Controlas e5 antes de que salte el caballo."],
      ["h5", "Gana espacio."],
    ],
    plan: ["Alfil a h7, luego ...e6 y ...Cgf6.", "Puedes enrocar a cualquiera de los dos lados.", "Rompe el centro con ...c5 cuando estés listo."],
  },
  {
    kind: "opening", id: "escandinava", name: "Defensa Escandinava", side: "b", match: "Defensa Escandinava",
    idea: "Resuelves el centro en la primera jugada. Muy poca teoría: siempre llegas a tu posición.",
    moves: [
      ["e4", "Centro."],
      ["d5", "La Escandinava: golpeas ya."],
      ["exd5", "Captura."],
      ["Qxd5", "Recuperas el peón. La dama sale pronto, y el blanco querrá ganar tiempos con ella."],
      ["Nc3", "Ataca la dama."],
      ["Qa5", "Una casilla segura, desde donde clava ideas en c3."],
      ["d4", "Centro."],
      ["Nf6", "Desarrollo."],
      ["Nf3", "Desarrollo."],
      ["c6", "Das una retirada a la dama y controlas d5."],
      ["Bc4", "Activo, mira a f7."],
      ["Bf5", "El alfil sale antes de jugar ...e6."],
      ["Bd2", "Prepara un ataque a la descubierta sobre tu dama."],
      ["e6", "Estructura Caro-Kann: muy sólida."],
      ["O-O", "Rey seguro."],
    ],
    plan: ["Ten vista a Cd5 o Ce4: retira la dama a d8 o c7 si hace falta.", "Desarrolla ...Cbd7 y ...Ae7, y enroca.", "Tu estructura no tiene debilidades: cambia piezas sin miedo."],
  },
  {
    kind: "opening", id: "india-rey", name: "Defensa India de Rey", side: "b", match: "Defensa India de Rey",
    idea: "Cedes el centro al principio para atacarlo después, y acabas asaltando al rey blanco.",
    moves: [
      ["d4", "Centro."],
      ["Nf6", "Impides e4 por ahora, sin comprometer peones."],
      ["c4", "Más centro."],
      ["g6", "Preparas el alfil en g7: esto se llama fianchetto."],
      ["Nc3", "Prepara e4."],
      ["Bg7", "El alfil domina la gran diagonal."],
      ["e4", "Centro enorme."],
      ["d6", "Frenas e5. Es la posición base de la India de Rey."],
      ["Nf3", "Variante clásica."],
      ["O-O", "Primero el rey, luego la pelea."],
      ["Be2", "Desarrollo."],
      ["e5", "Ahora sí: golpeas el centro."],
      ["O-O", "Rey seguro."],
      ["Nc6", "Presionas d4 para que el blanco se decida."],
      ["d5", "Cierra el centro."],
      ["Ne7", "Variante Mar del Plata: el caballo va hacia el flanco de rey."],
      ["Ne1", "El blanco prepara su avance en el flanco de dama."],
    ],
    plan: ["Con el centro cerrado, se ataca en los flancos: el tuyo es el de rey.", "Retira el caballo de f6 y avanza ...f5, ...f4 y ...g5.", "Es una carrera: el blanco va por c5. No te entretengas."],
  },
  {
    kind: "opening", id: "nimzoindia", name: "Defensa Nimzoindia", side: "b", match: "Defensa Nimzoindia",
    idea: "Clavas el caballo de c3 para controlar e4 con piezas en vez de con peones.",
    moves: [
      ["d4", "Centro."],
      ["Nf6", "Controlas e4 y d5."],
      ["c4", "Espacio."],
      ["e6", "Abres paso al alfil."],
      ["Nc3", "Amenaza e4."],
      ["Bb4", "La Nimzoindia: con el caballo clavado, e4 ya no es posible."],
      ["e3", "Variante Rubinstein, la más sólida."],
      ["O-O", "Rey seguro."],
      ["Bd3", "Vuelve a preparar e4."],
      ["d5", "Lo frenas con un peón."],
      ["Nf3", "Desarrollo."],
      ["c5", "Atacas el centro por los dos lados."],
      ["O-O", "Rey seguro."],
      ["Nc6", "Todas tus piezas miran al centro."],
      ["a3", "Pregunta al alfil: puedes capturar en c3."],
    ],
    plan: ["Cambiar en c3 le deja peones doblados: atácalos después.", "Si tomas en c4, juega contra su centro con ...e5 o ...b6.", "Evita abrir la posición si él conserva la pareja de alfiles."],
  },
  {
    kind: "opening", id: "eslava", name: "Defensa Eslava", side: "b", match: "Defensa Eslava",
    idea: "Sostienes d5 con el peón de c para no encerrar el alfil. La respuesta más firme al Gambito de Dama.",
    moves: [
      ["d4", "Centro."],
      ["d5", "Centro."],
      ["c4", "Gambito de Dama."],
      ["c6", "La Eslava: defiendes d5 y el alfil de c8 sigue libre."],
      ["Nf3", "Desarrollo."],
      ["Nf6", "Desarrollo."],
      ["Nc3", "Presión sobre d5."],
      ["dxc4", "Tomas ahora, con la idea de ...b5 para conservar el peón."],
      ["a4", "Impide ...b5, pero debilita b4."],
      ["Bf5", "Variante checa: el alfil sale y controla e4."],
      ["e3", "Prepara recuperar el peón."],
      ["e6", "Abres paso al otro alfil."],
      ["Bxc4", "Peón recuperado."],
      ["Bb4", "Ocupas la casilla que debilitó a4."],
      ["O-O", "Rey seguro."],
      ["O-O", "Desarrollo casi completo."],
      ["Qe2", "Prepara e4."],
    ],
    plan: ["Desarrolla ...Cbd7 y prepara ...c5 o ...e5.", "Si juega e4, retira el alfil a g6 y presiona ese peón.", "La casilla b4 es tuya para siempre."],
  },
  ...FAMOUS,
];

export const MOTIFS: MotifLesson[] = [
  {
    kind: "motif", id: "horquilla", name: "Horquilla o ataque doble", group: "tactics", theme: "fork",
    what: "Una pieza ataca a dos a la vez y el rival solo puede salvar una. La más famosa es la del caballo.",
    steps: ["Busca dos piezas valiosas a un salto de caballo.", "Si una es el rey, el jaque obliga y ganas la otra."],
    fen: "r3k2r/ppp2ppp/8/3N4/8/8/PPP2PPP/R3K2R w - - 0 1", line: ["Nxc7+"], task: "Ataca al rey y a la torre a la vez.",
  },
  {
    kind: "motif", id: "clavada", name: "Clavada", group: "tactics", theme: "pin",
    what: "Una pieza no puede apartarse porque dejaría a otra más valiosa en la línea. Si detrás está el rey, es una clavada absoluta: moverla es ilegal.",
    steps: ["Localiza la pieza clavada.", "Atácala con algo que valga menos, mejor un peón."],
    fen: "4k3/ppp2ppp/3p4/4n3/8/8/PPP2PPP/4R1K1 w - - 0 1", line: ["f4"], task: "El caballo está clavado por la torre. Gánalo.",
  },
  {
    kind: "motif", id: "enfilada", name: "Enfilada", group: "tactics", theme: "skewer",
    what: "Es la clavada al revés: la pieza valiosa está delante, se aparta y cae la de atrás.",
    steps: ["Busca al rey y a otra pieza en la misma línea.", "Da jaque por esa línea."],
    fen: "4q3/pp4pp/8/4k3/8/8/PP4PP/3R2K1 w - - 0 1", line: ["Re1+"], task: "Rey y dama están en la misma columna.",
  },
  {
    kind: "motif", id: "descubierta", name: "Ataque a la descubierta", group: "tactics", theme: "discovered",
    what: "Mueves una pieza y abres el ataque de otra que estaba detrás. Si la que se mueve también amenaza, son dos ataques en una jugada.",
    steps: ["Mira qué piezas tuyas están una detrás de otra.", "Aparta la de delante con jaque o captura."],
    fen: "rn3rk1/ppp2ppp/8/8/3q4/3B4/PPP2PPP/3Q1RK1 w - - 0 1", line: ["Bxh7+", "Kxh7", "Qxd4"], task: "Tu dama mira a la suya, pero el alfil estorba. Apártalo con jaque.",
  },
  {
    kind: "motif", id: "jaque-doble", name: "Jaque doble", group: "tactics", theme: "mate",
    what: "Dos piezas dan jaque a la vez. No se puede capturar ni tapar las dos: el rey está obligado a moverse.",
    steps: ["Atrae al rey a la línea que quieres abrir, aunque cueste la dama.", "Abre la línea dando otro jaque."],
    fen: "rnb1kb1r/pp3ppp/2p5/4q3/4n3/3Q4/PPPB1PPP/2KR1BNR w kq - 0 9", line: ["Qd8+", "Kxd8", "Bg5+", "Kc7", "Bd8#"], task: "Réti contra Tartakower, Viena 1910. Mate en tres con sacrificio de dama.",
  },
  {
    kind: "motif", id: "defensor", name: "Eliminar al defensor", group: "tactics", theme: "calculation",
    what: "Si una pieza sostiene toda la defensa, captúrala o échala y lo que protegía se cae.",
    steps: ["Pregunta qué impide tu amenaza.", "Elimina justo esa pieza."],
    fen: "r1b2rk1/pp3ppp/2n2n2/q5B1/8/2PQ4/PPB2PPP/R4RK1 w - - 0 1", line: ["Bxf6"], task: "Solo el caballo de f6 evita el mate en h7.",
  },
  {
    kind: "motif", id: "al-paso", name: "Captura al paso", group: "tactics", theme: "discovered",
    what: "Un peón rival avanza dos casillas y cae al lado del tuyo: puedes capturarlo como si hubiera avanzado una. Solo vale en la jugada siguiente.",
    steps: ["Mira si el último avance fue de dos casillas y ha quedado junto a tu peón.", "Captura en diagonal, en la casilla que se saltó.", "Aquí, además, se abre la columna de tu torre."],
    fen: "4k3/2q2ppp/8/3pP3/8/8/5PPP/4R1K1 w - d6 0 1", line: ["exd6+"], task: "El negro acaba de jugar d5. Captura al paso con doble amenaza.",
  },
  {
    kind: "motif", id: "coronacion-menor", name: "Coronar un caballo", group: "tactics", theme: "fork",
    what: "Un peón que llega al final no tiene por qué ser dama. A veces un caballo da jaque y ataca a otra pieza a la vez.",
    steps: ["Antes de pedir dama, mira qué haría un caballo en esa casilla.", "Busca el salto que da jaque."],
    fen: "8/2P1k3/1q6/8/8/8/6PP/7K w - - 0 1", line: ["c8=N+"], task: "Corona con doble ataque.",
  },
  {
    kind: "motif", id: "pasillo", name: "Mate del pasillo", group: "mates", theme: "back_rank",
    what: "El rey queda encerrado tras sus propios peones y una torre o dama entra en la última fila.",
    steps: ["¿Tiene el rey casilla de escape?", "¿Quién vigila la última fila?"],
    fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", line: ["Rd8#"], task: "Mate en una.",
  },
  {
    kind: "motif", id: "pastor", name: "Mate del pastor", group: "mates", theme: "mate",
    what: "Dama y alfil contra f7 en cuatro jugadas. Conócelo sobre todo para que no te lo den: basta con defender f7 o echar a la dama a tiempo.",
    steps: ["f7 solo lo defiende el rey.", "La dama captura protegida por el alfil."],
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4", line: ["Qxf7#"], task: "El negro acaba de olvidarse de f7.",
  },
  {
    kind: "motif", id: "coz", name: "Mate de la coz", group: "mates", theme: "mate",
    what: "El rey queda ahogado por sus propias piezas y un caballo le da mate. Se fuerza sacrificando la dama: es el legado de Philidor.",
    steps: ["El rey está en el rincón y el caballo da jaque desde f7.", "Obliga a una pieza rival a tapar la última salida."],
    fen: "r4r1k/6pp/7N/8/2Q5/8/5PPP/6K1 w - - 0 1", line: ["Qg8+", "Rxg8", "Nf7#"], task: "Sacrifica la dama y da mate con el caballo.",
  },
  {
    kind: "motif", id: "opera", name: "Mate de la ópera", group: "mates", theme: "mate",
    what: "Torre en la última fila protegida por un alfil. Morphy lo dio en 1858 en un palco de la Ópera de París.",
    steps: ["El alfil de g5 cubre d8.", "Aparta al caballo que defiende esa casilla."],
    fen: "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16", line: ["Qb8+", "Nxb8", "Rd8#"], task: "Termina como Morphy: mate en dos.",
  },
  {
    kind: "motif", id: "legal", name: "Mate de Légal", group: "mates", theme: "mate",
    what: "Ignoras la clavada, entregas la dama y das mate con tres piezas menores.",
    steps: ["El alfil de g4 clava el caballo contra la dama, pero no contra el rey.", "Mira si tus tres piezas menores llegan al rey."],
    fen: "rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5", line: ["Nxe5", "Bxd1", "Bxf7+", "Ke7", "Nd5#"], task: "Rompe la clavada. Si el rival toma la dama, hay mate.",
  },
  {
    kind: "motif", id: "anastasia", name: "Mate de Anastasia", group: "mates", theme: "mate",
    what: "El caballo en e7 quita g8 y g6, y la torre remata por la columna h.",
    steps: ["El caballo ya encierra al rey.", "Trae la torre a la columna del rey."],
    fen: "5r2/4Nppk/8/3R4/8/8/5PPP/6K1 w - - 0 1", line: ["Rh5#"], task: "Mate en una.",
  },
  {
    kind: "motif", id: "arabe", name: "Mate árabe", group: "mates", theme: "mate",
    what: "Torre y caballo contra el rey en el rincón. Aparece ya en manuscritos árabes de hace mil años.",
    steps: ["El caballo en f6 cubre g8 y protege h7.", "La torre entra al lado del rey."],
    fen: "5r1k/R7/5N2/8/8/8/5PPP/6K1 w - - 0 1", line: ["Rh7#"], task: "Mate en una.",
  },
  {
    kind: "motif", id: "boden", name: "Mate de Boden", group: "mates", theme: "mate",
    what: "Dos alfiles cruzan sus diagonales sobre un rey que ha enrocado largo.",
    steps: ["Un alfil ya controla b8 y c7.", "El otro llega por la diagonal que falta."],
    fen: "2kr4/p2n1ppp/2p5/8/5B2/8/PP2BPPP/6K1 w - - 0 1", line: ["Ba6#"], task: "Mate en una.",
  },
];

export const PLAYS: PlayLesson[] = [
  {
    kind: "play", id: "dos-torres", name: "Mate con dos torres", group: "basic", theme: "endgame", goal: "win",
    what: "El mate de la escalera. Una torre corta una fila y la otra da jaque en la siguiente. No hace falta el rey.",
    steps: ["Una torre corta el paso al rey en una fila.", "La otra da jaque en la fila de al lado y lo empuja.", "Repite como una escalera hasta el borde.", "Si el rey se acerca a una torre, llévala lejos por la misma fila."],
    fen: "8/8/8/4k3/8/8/8/R3K2R w - - 0 1", task: "Da mate con las dos torres.",
  },
  {
    kind: "play", id: "dama", name: "Mate con dama y rey", group: "basic", theme: "endgame", goal: "win",
    what: "La dama encierra y el rey ayuda a rematar. El peligro es ahogar al rival: serían tablas.",
    steps: ["Pon la dama a un salto de caballo del rey rival.", "Imita sus movimientos con la dama para llevarlo al borde.", "En el borde, deja quieta la dama y acerca tu rey.", "Antes de cada jugada: ¿le queda alguna casilla? Si no, es ahogado."],
    fen: "8/8/8/4k3/8/8/8/3QK3 w - - 0 1", task: "Da mate sin ahogar al rey.",
  },
  {
    kind: "play", id: "torre", name: "Mate con torre y rey", group: "basic", theme: "endgame", goal: "win",
    what: "El final más útil que puedes aprender. La torre hace una caja y el rey la va cerrando.",
    steps: ["Corta al rey con la torre: esa fila o columna es una pared.", "Acerca tu rey hasta ponerlo enfrente del suyo.", "Con los reyes enfrentados, da jaque con la torre: tiene que retroceder.", "Si no puedes avanzar, haz una jugada de espera con la torre."],
    fen: "8/8/8/4k3/8/8/8/R3K3 w - - 0 1", task: "Da mate con la torre. Tienes 50 jugadas.",
  },
  {
    kind: "play", id: "dos-alfiles", name: "Mate con dos alfiles", group: "basic", theme: "endgame", goal: "win",
    what: "Los alfiles en diagonales contiguas forman una pared. El mate solo se da en un rincón.",
    steps: ["Coloca los alfiles uno al lado del otro en el centro.", "Avanza con el rey por delante, quitando casillas.", "Empuja al rival hacia un rincón.", "En el rincón, cuidado con el ahogado: usa una jugada de espera."],
    fen: "8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1", task: "Da mate con los dos alfiles.",
  },
  {
    kind: "play", id: "alfil-caballo", name: "Mate con alfil y caballo", group: "basic", theme: "endgame", goal: "win",
    what: "El más difícil de los mates básicos. Solo funciona en un rincón del color de tu alfil.",
    steps: ["Centraliza el rey y lleva al rival al borde.", "Huirá al rincón del color contrario a tu alfil.", "Échalo de ahí hacia el otro rincón: el caballo dibuja una W por la séptima fila.", "Remata en el rincón del color del alfil."],
    fen: "8/8/8/4k3/8/8/8/2B1K1N1 w - - 0 1", task: "Reto avanzado: da mate antes de 50 jugadas.",
  },
  {
    kind: "play", id: "cuadrado", name: "La regla del cuadrado", group: "theory", theme: "endgame", goal: "win",
    what: "Dibuja un cuadrado desde el peón hasta la última fila. Si el rey rival no puede entrar en él, el peón corona solo.",
    steps: ["Cuenta las casillas que le faltan al peón.", "Haz un cuadrado con ese lado hacia el rey rival.", "Si te toca y el rey está fuera, avanza sin mirar atrás."],
    fen: "8/8/8/5k2/P7/8/8/7K w - - 0 1", task: "El rey negro está fuera del cuadrado. Corona y gana.",
  },
  {
    kind: "play", id: "rey-sexta", name: "Rey en sexta: el peón gana", group: "theory", theme: "endgame", goal: "win",
    what: "Con el rey delante de su peón y en la sexta fila, se gana siempre, mueva quien mueva.",
    steps: ["El rey va delante y el peón detrás.", "Aparta el rey hacia un lado para abrir paso al peón.", "Acompaña al peón hasta la séptima sin dar jaque."],
    fen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1", task: "Corona el peón y da mate.",
  },
  {
    kind: "play", id: "oposicion", name: "La oposición", group: "theory", theme: "endgame", goal: "draw",
    what: "Dos reyes enfrentados con una casilla en medio. Quien no tiene que mover tiene la oposición y el otro debe ceder. Con ella se salvan finales con un peón de menos.",
    steps: ["Ponte enfrente del rey rival, dejando una casilla.", "Cuando él se aparte, vuelve a ponerte enfrente.", "Si tienes que retroceder, hazlo recto hacia atrás."],
    fen: "4k3/8/8/4K3/4P3/8/8/8 b - - 0 1", task: "Tienes un peón menos. Aguanta el empate con la oposición.",
  },
  {
    kind: "play", id: "lucena", name: "La posición de Lucena", group: "theory", theme: "endgame", goal: "win",
    what: "El final de torres más importante. Tu rey tapa a su propio peón y sale construyendo un puente con la torre.",
    steps: ["Aleja al rey rival con un jaque de torre.", "Lleva la torre a la cuarta fila.", "Saca el rey. Cuando te den jaques, tápalos con la torre: ese es el puente."],
    fen: "1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1", task: "Construye el puente y corona.",
  },
  {
    kind: "play", id: "philidor", name: "La posición de Philidor", group: "theory", theme: "endgame", goal: "draw",
    what: "La defensa clásica de torre contra torre y peón. Tu torre no deja pasar al rey rival por su sexta fila.",
    steps: ["Coloca la torre en la tercera fila contando desde tu lado.", "Espera moviéndola por esa fila.", "En cuanto el peón avance a esa fila, llévala al fondo y da jaques por detrás."],
    fen: "4k3/7R/8/3KP3/8/8/8/r7 b - - 0 1", task: "Aguanta el empate.",
  },
  {
    kind: "play", id: "columna-abierta", name: "Columna abierta", group: "strategy", theme: "positional", goal: "free",
    what: "Una columna sin peones es una autopista para las torres. Quien la domina entra en la séptima fila.",
    steps: ["Pon una torre en la columna antes que el rival.", "Dobla las torres.", "Entra en la séptima: allí ataca peones y encierra al rey."],
    fen: "r4rk1/pp3ppp/4p3/3p4/3P4/4P3/PP3PPP/R4RK1 w - - 0 1", task: "La columna c está libre. Ocúpala y sigue la partida.",
  },
  {
    kind: "play", id: "puesto-avanzado", name: "Puesto avanzado", group: "strategy", theme: "positional", goal: "free",
    what: "Una casilla en campo rival que ningún peón suyo puede atacar. Un caballo ahí vale casi como una torre.",
    steps: ["Busca casillas que sus peones ya no pueden defender.", "Lleva un caballo y apóyalo con un peón.", "Desde ahí, prepara un ataque en el flanco."],
    fen: "r2q1rk1/pp3ppp/3p1b2/2pNp3/2P1P3/3P4/PP3PPP/R2Q1RK1 w - - 0 1", task: "Tu caballo de d5 no se puede echar. Aprovéchalo.",
  },
  {
    kind: "play", id: "peon-aislado", name: "Peón aislado", group: "strategy", theme: "positional", goal: "free",
    what: "Un peón sin compañeros en las columnas de al lado. Da espacio y ataque en el medio juego, pero es débil en el final.",
    steps: ["Si es tuyo: ataca, evita cambiar piezas y busca d5.", "Si es del rival: bloquéalo con un caballo y cambia piezas.", "Las torres van a e1 y d1."],
    fen: "r1bq1rk1/pp2bppp/2n1pn2/8/3P4/2NB1N2/PP3PPP/R1BQ1RK1 w - - 0 1", task: "El peón de d4 está aislado. Juega activo.",
  },
  {
    kind: "play", id: "peon-pasado", name: "Peón pasado", group: "strategy", theme: "endgame", goal: "free",
    what: "Un peón sin peones rivales delante ni a los lados. Hay que empujarlo: ata a las piezas enemigas.",
    steps: ["Coloca la torre detrás del peón.", "Avánzalo cuando sea seguro.", "Si lo bloquean, juega en el otro flanco: el rival no llega a los dos."],
    fen: "3r2k1/5ppp/8/1P6/8/8/5PPP/1R4K1 w - - 0 1", task: "Tu torre ya está detrás. Empuja.",
  },
];

export const LESSON_LIST: AcademyLesson[] = [...OPENINGS, ...MOTIFS, ...PLAYS, ...CONCEPTS];

/** The twelve areas of the theory. */
export const AREAS = {
  fundamentos: { name: "Fundamentos", what: "Tablero, piezas, reglas y notación" },
  aperturas: { name: "Aperturas", what: "Principios, repertorio y más de 3000 variantes" },
  tactica: { name: "Táctica", what: "Golpes que ganan material" },
  patrones: { name: "Mates con nombre", what: "Dibujos que hay que reconocer al instante" },
  calculo: { name: "Cálculo", what: "Cómo pensar cada jugada" },
  estrategia: { name: "Estrategia", what: "Planes, espacio y piezas activas" },
  peones: { name: "Estructuras de peones", what: "Aislados, doblados, cadenas y mayorías" },
  "medio-juego": { name: "Medio juego", what: "Atacar, defender y cambiar piezas" },
  profilaxis: { name: "Profilaxis", what: "Casillas débiles y planes del rival" },
  finales: { name: "Finales", what: "Mates básicos, peones y torres" },
  competicion: { name: "Competición", what: "Reloj, nervios y cómo aprender de cada partida" },
  historia: { name: "Historia", what: "Partidas que cambiaron el ajedrez" },
} as const;
export type AreaId = keyof typeof AREAS;

const MOVED: Record<string, AreaId> = { "al-paso": "fundamentos", "coronacion-menor": "fundamentos", "peon-aislado": "peones", "peon-pasado": "peones" };

export function areaOf(l: AcademyLesson): AreaId {
  if (l.kind === "concept") return l.area;
  if (MOVED[l.id]) return MOVED[l.id];
  if (l.kind === "opening") return "aperturas";
  if (l.kind === "motif") return l.group === "mates" ? "patrones" : "tactica";
  return l.group === "strategy" ? "estrategia" : "finales";
}

/** Where to learn about each kind of error found in my games. */
export const LESSON_FOR: Record<ThemeId, string> = {
  mate: "ahogado", back_rank: "pasillo-dos", hanging: "cuenta", free_piece: "indefensas", fork: "horquilla", pin: "clavada", skewer: "enfilada",
  discovered: "descubierta", calculation: "forzantes", king_safety: "enroque", opening: "principios", endgame: "simplificar", positional: "peor-pieza",
};

/** All the theory in the order it is best learnt, mixing openings, tactics,
 *  mates and endings. Every lesson is in exactly one stage (there is a test). */
export const COURSE: { name: string; ids: string[] }[] = [
  { name: "Lo primero", ids: ["tablero", "piezas-largas", "caballo-peon", "jaque", "ahogado", "dos-torres", "cuenta", "enroque", "principios", "dama", "pasillo", "dama-pronto", "pastor", "notacion", "horquilla", "italiana", "forzantes", "al-paso", "clavada", "tablas", "torre", "amenaza-rival", "cuadrado", "londres", "enfilada"] },
  { name: "Tu repertorio", ids: ["indefensas", "espanola", "descubierta", "simplificar", "siciliana", "rey-sexta", "reloj", "gambito-dama", "defensor", "francesa", "oposicion", "partida-opera", "caro-kann", "lolli", "legal", "tras-error", "escandinava", "columna-abierta", "escocesa", "coronacion-menor", "analizar", "cuatro-caballos"] },
  { name: "Atacar con nombre", ids: ["desviacion", "dos-caballos", "rey-centro", "opera", "gambito-rey", "atraccion", "jaque-doble", "evans", "sacrificio-griego", "coz", "vienesa", "sobrecarga", "anastasia", "danes", "pasillo-dos", "arabe", "morra", "intermedia", "boden", "budapest", "damiano", "peon-pasado", "atrapada", "trompowsky", "inmortal"] },
  { name: "Defensas y planes", ids: ["peor-pieza", "petrov", "candidatas", "philidor-defensa", "peon-aislado", "defensa-activa", "alapin", "prevenir", "eslava", "puesto-avanzado", "doblados", "qga", "visualizar", "nimzoindia", "retrasado", "philidor", "india-rey", "espacio", "lucena", "cadena", "alfil-malo", "pirc", "ruptura", "alekhine", "con-desventaja", "holandesa"] },
  { name: "Nivel de club", ids: ["flancos-opuestos", "dragon", "dos-alfiles", "casillas-debiles", "catalana", "islas", "grunfeld", "minorias", "inglesa", "interferencia", "semieslava", "triangulacion", "reti", "dos-alfiles-lasker", "india-dama", "benoni", "partida-siglo", "benko", "alfil-caballo"] },
];
export const COURSE_IDS = COURSE.flatMap((s) => s.ids);

/** Words every player needs. */
export const GLOSSARY: [term: string, meaning: string][] = [
  ["Jaque", "Amenaza directa al rey. Se responde moviendo el rey, tapando o capturando."],
  ["Jaque mate", "Jaque del que no se puede salir. Termina la partida."],
  ["Ahogado", "El que mueve no está en jaque, pero no tiene ninguna jugada legal. Son tablas."],
  ["Enroque", "Rey y torre se mueven a la vez. No vale si alguno se ha movido, ni si el rey está en jaque o pasa por una casilla atacada."],
  ["Captura al paso", "Si un peón avanza dos casillas y cae al lado del tuyo, puedes capturarlo como si hubiera avanzado una, solo en la jugada siguiente."],
  ["Coronación", "Un peón que llega al final se convierte en dama, torre, alfil o caballo."],
  ["Fianchetto", "Desarrollar un alfil por g2, b2, g7 o b7, en la diagonal larga."],
  ["Gambito", "Entregar material en la apertura, casi siempre un peón, a cambio de tiempo o centro."],
  ["Tiempo", "Una jugada útil. Se gana cuando el rival tiene que responder a tu amenaza."],
  ["Pieza menor y mayor", "Menores: caballo y alfil, unos 3 puntos. Mayores: torre, 5, y dama, 9."],
  ["Calidad", "La diferencia entre una torre y una pieza menor."],
  ["Zugzwang", "Estar obligado a mover cuando cualquier jugada empeora la posición."],
  ["Jugada intermedia", "En lugar de recapturar, intercalas antes una amenaza mayor. También zwischenzug."],
  ["Sacrificio", "Entregar material a cambio de ataque, posición o mate."],
];
