import type { ThemeId } from "./types";

export interface Lesson {
  name: string;
  /** What keeps happening, in one sentence. */
  problem: string;
  /** The trick to remember at the board. */
  trick: string;
  /** What to check before moving. */
  steps: string[];
}

export const LESSONS: Record<ThemeId, Lesson> = {
  hanging: {
    name: "Piezas colgadas",
    problem: "Dejas piezas que el rival puede capturar gratis.",
    trick: "Antes de soltar la pieza, mira la casilla de destino como si jugaras con el otro color.",
    steps: [
      "¿Qué piezas mías quedan sin defensa después de esta jugada?",
      "¿La pieza que muevo estaba defendiendo a otra?",
      "Cuenta atacantes y defensores en la casilla a la que vas.",
    ],
  },
  free_piece: {
    name: "Capturas gratis sin ver",
    problem: "El rival deja material suelto y no lo capturas.",
    trick: "Después de cada jugada rival, pregúntate qué ha dejado de defender.",
    steps: [
      "Repasa todas las capturas posibles, incluso las que parecen malas.",
      "Busca piezas rivales sin defensa.",
      "Si la captura parece gratis, comprueba la respuesta del rival y tómala.",
    ],
  },
  fork: {
    name: "Ataques dobles",
    problem: "Una sola pieza ataca a dos a la vez y se pierde o se deja de ganar material.",
    trick: "Dos piezas en casillas del mismo color están a tiro de caballo. Vigila los saltos con jaque.",
    steps: [
      "Localiza los caballos y mira a qué casillas saltan.",
      "¿Hay dos piezas sin defensa que una dama o un caballo pueda atacar juntas?",
      "Empieza por los jaques: son los ataques dobles más difíciles de parar.",
    ],
  },
  pin: {
    name: "Clavadas",
    problem: "Una pieza no puede moverse porque detrás hay otra más valiosa.",
    trick: "Una pieza clavada no defiende de verdad. Atácala otra vez, a ser posible con un peón.",
    steps: [
      "Busca rey o dama en la misma línea que otra pieza suya.",
      "Si hay clavada, suma atacantes sobre la pieza clavada.",
      "Si la clavada es tuya, sal de la línea antes de que la aprovechen.",
    ],
  },
  skewer: {
    name: "Enfiladas",
    problem: "La pieza valiosa se aparta y cae la que estaba detrás.",
    trick: "Evita alinear rey, dama y torres en la misma fila, columna o diagonal abierta.",
    steps: [
      "Mira qué piezas importantes están en línea.",
      "¿Puede una torre, alfil o dama entrar en esa línea con jaque?",
      "En finales, revisa siempre los jaques laterales.",
    ],
  },
  discovered: {
    name: "Ataques a la descubierta",
    problem: "Al mover una pieza se abre el ataque de otra que estaba detrás.",
    trick: "Fíjate en las piezas que tienen una torre, alfil o dama detrás: su salto puede llevar doble amenaza.",
    steps: [
      "Traza las líneas de torres, alfiles y damas a través de la primera pieza.",
      "¿Qué se abre si esa pieza se mueve?",
      "Busca que la pieza que se aparta también amenace algo.",
    ],
  },
  mate: {
    name: "Mates",
    problem: "Hay un mate forzado en la posición y se escapa, o se permite.",
    trick: "Mira todos los jaques primero, siempre, en los dos sentidos.",
    steps: [
      "Haz la lista de jaques posibles, aunque parezcan un sacrificio.",
      "Para cada jaque, cuenta las casillas de escape del rey.",
      "Antes de mover, busca también los jaques que tendrá el rival.",
    ],
  },
  back_rank: {
    name: "Mate del pasillo",
    problem: "Un rey encerrado tras sus peones recibe mate en la última fila.",
    trick: "Con la posición tranquila, abre una casilla de escape al rey.",
    steps: [
      "¿Mi rey tiene escape si entra una torre en la última fila?",
      "¿Qué pieza vigila esa fila? No la muevas sin pensar.",
      "¿El rey rival tiene el mismo problema?",
    ],
  },
  calculation: {
    name: "Cálculo de variantes",
    problem: "Una secuencia corta de jugadas forzadas cambia el material y no se calcula hasta el final.",
    trick: "Calcula jaques, capturas y amenazas, y no pares hasta que la posición esté tranquila.",
    steps: [
      "Elige dos o tres jugadas candidatas antes de calcular.",
      "Sigue cada captura hasta que no quede ninguna.",
      "Cuenta el material al final de la línea, no a la mitad.",
    ],
  },
  king_safety: {
    name: "Seguridad del rey",
    problem: "Se debilita la defensa del rey con damas en el tablero.",
    trick: "Los peones del enroque no vuelven atrás. Muévelos solo con un motivo concreto.",
    steps: [
      "Enroca antes de abrir el centro.",
      "¿Qué casillas quedan débiles si avanzo este peón?",
      "Cuenta cuántas piezas rivales apuntan a tu rey.",
    ],
  },
  opening: {
    name: "Primeras jugadas",
    problem: "Pierdes ventaja en la apertura sin que haya una táctica de por medio.",
    trick: "Centro, desarrollo y enroque: una pieza nueva en cada jugada.",
    steps: [
      "¿Me queda alguna pieza menor en su casilla inicial?",
      "Evita mover la misma pieza dos veces sin necesidad.",
      "Repasa en la partida cuál era la jugada del motor y qué desarrollaba.",
    ],
  },
  endgame: {
    name: "Técnica de finales",
    problem: "La ventaja cambia con pocas piezas y sin tácticas claras.",
    trick: "En el final, el rey es una pieza de ataque: llévalo al centro.",
    steps: [
      "Activa el rey antes de empujar peones.",
      "Coloca las torres detrás de los peones pasados.",
      "Antes de cambiar piezas, decide si el final de peones se gana.",
    ],
  },
  positional: {
    name: "Plan y posición",
    problem: "La jugada empeora la posición sin perder material de inmediato.",
    trick: "Si no hay nada forzado, mejora tu peor pieza.",
    steps: [
      "¿Cuál es mi pieza menos activa y dónde estaría mejor?",
      "¿Qué quiere hacer el rival? Impídelo si es fácil.",
      "Compara tu idea con la jugada del motor en el análisis.",
    ],
  },
};

export const THEME_IDS = Object.keys(LESSONS) as ThemeId[];
