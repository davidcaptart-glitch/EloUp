import type { OpeningLesson } from "./academy";
import type { Color } from "./types";

// More openings with a name every player hears sooner or later. Same rules as
// academy.ts: the engine checks every move in tests/academy.test.ts.
// Each line of `text` is "SAN note".

function opening(side: Color, id: string, name: string, match: string, idea: string, text: string, plan: string[]): OpeningLesson {
  const moves = text.trim().split("\n").map((row): [string, string] => {
    const [san, ...note] = row.trim().split(" ");
    return [san, note.join(" ")];
  });
  return { kind: "opening", id, name, side, match, idea, moves, plan };
}

export const FAMOUS: OpeningLesson[] = [
  opening("w", "evans", "Gambito Evans", "Evans Gambit",
    "Una Italiana con sacrificio: das un peón para montar un centro enorme mientras el alfil negro huye.", `
    e4 Centro y líneas abiertas.
    e5 El negro reclama su parte.
    Nf3 Atacas e5.
    Nc6 Lo defiende.
    Bc4 Italiana: el alfil mira a f7.
    Bc5 El negro responde igual.
    b4 El Gambito Evans: ofreces el peón para ganar tiempo.
    Bxb4 Acepta.
    c3 Echas al alfil y preparas d4.
    Ba5 Se retira y sigue mirando a c3.
    d4 Centro completo: esto es lo que has comprado con el peón.
    exd4 El negro toma otro.
    O-O Primero el rey: las líneas abiertas son para tus torres.
    Nge7 Prepara el enroque y sostiene c6.`,
    ["Recupera d4 con cxd4 y mantén los dos peones del centro.", "Usa la dama en b3 junto al alfil contra f7.", "Juega rápido y activo: tienes un peón menos."]),
  opening("w", "dos-caballos", "Dos Caballos y el hígado frito", "Two Knights Defense",
    "El caballo salta a g5 y ataca f7 en la cuarta jugada. Si el negro se equivoca, llega el famoso ataque del hígado frito.", `
    e4 Centro.
    e5 Centro.
    Nf3 Atacas e5.
    Nc6 Lo defiende.
    Bc4 Apuntas a f7.
    Nf6 La Defensa de los Dos Caballos: contraataca e4.
    Ng5 Segundo atacante contra f7.
    d5 La única forma cómoda de tapar al alfil.
    exd5 Tomas. Si ahora captura con el caballo, puedes sacrificar en f7: es el hígado frito.
    Na5 Lo correcto: ataca al alfil en vez de recuperar el peón.
    Bb5+ Jaque para ganar tiempo.
    c6 Tapa y ofrece un peón para desarrollarse rápido.
    dxc6 Lo aceptas.
    bxc6 Recupera y vuelve a atacar al alfil.`,
    ["Retira el alfil: a e2 es lo más seguro.", "Tienes un peón más y el negro mejor desarrollo: completa el tuyo cuanto antes.", "Tu caballo de g5 tendrá que volver por f3 o h3."]),
  opening("w", "gambito-rey", "Gambito de Rey", "Gambito de Rey",
    "La apertura romántica del siglo XIX: entregas el peón de f para abrir la columna contra f7. El motor la ve algo inferior, pero entre aficionados da partidas muy vivas.", `
    e4 Centro.
    e5 Centro.
    f4 El Gambito de Rey: desvías el peón de e5.
    exf4 Gambito aceptado.
    Nf3 Impides el jaque de dama en h4 y desarrollas.
    g5 Defiende el peón de f4.
    h4 Rompes su cadena antes de que se consolide.
    g4 Ataca el caballo.
    Ne5 Gambito Kieseritzky: el caballo salta al centro.
    Nf6 Defensa berlinesa: desarrolla y ataca e4.
    Bc4 Otra pieza contra f7.
    d5 Tapa la diagonal del alfil.
    exd5 Recuperas un peón.
    Bd6 Ataca al caballo y protege f4.`,
    ["Juega d4 para sostener el caballo y atacar f4.", "Enroca: la torre de f1 mira a la columna f.", "Es una lucha abierta: cada tiempo cuenta más que un peón."]),
  opening("w", "vienesa", "Apertura Vienesa", "Apertura Vienesa",
    "Preparas f4 sacando antes el caballo a c3. Un Gambito de Rey con más seguridad.", `
    e4 Centro.
    e5 Centro.
    Nc3 La Vienesa: defiendes e4 y dejas libre el peón de f.
    Nf6 Desarrolla y ataca e4.
    f4 Gambito Vienés: golpeas e5.
    d5 La mejor respuesta, en el centro.
    fxe5 Atacas al caballo.
    Nxe4 Salta al centro.
    Nf3 Desarrollas y controlas e5.
    Be7 Prepara el enroque.
    d4 Sostienes el peón de e5.
    O-O Rey seguro.`,
    ["Alfil a d3 para discutir el caballo de e4.", "Enroca: la columna f ya está abierta para tu torre.", "Tu peón de e5 gana espacio: cuídalo."]),
  opening("w", "cuatro-caballos", "Cuatro Caballos", "Apertura de los Cuatro Caballos",
    "Los cuatro caballos salen antes que nada. Sólida, simétrica y perfecta para aprender a desarrollar.", `
    e4 Centro.
    e5 Centro.
    Nf3 Primer caballo.
    Nc6 Segundo.
    Nc3 Tercero.
    Nf6 Cuarto: esta posición da nombre a la apertura.
    Bb5 Variante española: presionas al defensor de e5.
    Bb4 El negro copia.
    O-O Rey seguro.
    O-O También.
    d3 Defiendes e4 y abres paso al alfil.
    d6 Hace lo mismo.`,
    ["Alfil a g5: clavar el caballo de f6 es la idea principal.", "No copies hasta el final: en la simetría gana quien golpea primero.", "Lleva el caballo de c3 hacia el flanco de rey por e2 y g3."]),
  opening("w", "danes", "Gambito Danés", "Danish Gambit",
    "Entregas dos peones a cambio de dos alfiles que barren el tablero. Muy peligroso si el rival no conoce la respuesta.", `
    e4 Centro.
    e5 Centro.
    d4 Abres ya.
    exd4 Toma.
    c3 El Gambito Danés: ofreces otro.
    dxc3 Acepta.
    Bc4 Y otro más, a cambio de desarrollo.
    cxb2 Se lo lleva todo.
    Bxb2 Mira tus alfiles: apuntan a f7 y g7.
    d5 La defensa buena: devuelve un peón para respirar.
    Bxd5 Lo tomas con el alfil.
    Nf6 Desarrolla y ataca al alfil.`,
    ["Hay un golpe conocido: alfil por f7 y luego dama por d8.", "Desarrolla deprisa: tienes menos peones.", "Si llegas al final sin ataque, el material pesará en tu contra."]),
  opening("w", "alapin", "Siciliana Alapin", "Alapin Variation",
    "Contra la Siciliana sin memorizar mil variantes: preparas d4 con el peón de c.", `
    e4 Centro.
    c5 Siciliana.
    c3 La Alapin: quieres jugar d4 y recapturar con peón.
    Nf6 Ataca e4, que ya no puede defender el caballo desde c3.
    e5 Avanzas y lo echas.
    Nd5 Se instala en el centro.
    d4 Tu centro ideal.
    cxd4 Lo cambia.
    Nf3 No hay prisa por recuperar: desarrollas.
    Nc6 Ataca e5 y d4.
    cxd4 Ahora sí.
    d6 Golpea tu peón avanzado.`,
    ["Alfil a c4 para preguntar al caballo de d5.", "Enroca pronto y pon una torre en e1.", "Tu ventaja es el espacio: no cambies piezas sin motivo."]),
  opening("w", "morra", "Gambito Smith-Morra", "Smith-Morra Gambit",
    "Un peón a cambio de desarrollo y columnas abiertas contra la Siciliana. Favorito en partidas rápidas.", `
    e4 Centro.
    c5 Siciliana.
    d4 Abres enseguida.
    cxd4 Toma.
    c3 El Gambito Morra.
    dxc3 Acepta.
    Nxc3 Recuperas con desarrollo: tienes las columnas c y d.
    Nc6 Desarrollo.
    Nf3 Desarrollo.
    d6 Frena e5.
    Bc4 El alfil mira a f7.
    e6 Le cierra la diagonal.
    O-O Rey seguro.
    Nf6 Desarrollo.
    Qe2 Dejas d1 para la torre.
    Be7 Prepara el enroque.`,
    ["Torres a d1 y c1: son las columnas que has abierto.", "Amenaza e5 cuando la torre esté en d1.", "Si se cambian las damas, su peón de más empieza a valer."]),
  opening("w", "catalana", "Apertura Catalana", "Apertura Catalana",
    "Gambito de Dama con el alfil en g2. Presión larga y silenciosa, muy usada por los campeones del mundo.", `
    d4 Centro.
    Nf6 Controla e4.
    c4 Más centro.
    e6 Prepara ...d5.
    g3 La Catalana: el alfil irá a la gran diagonal.
    d5 Ocupa el centro.
    Bg2 Presionas d5 y, detrás, b7.
    Be7 Desarrollo tranquilo.
    Nf3 Desarrollo.
    O-O Rey seguro.
    O-O Tú también.
    dxc4 Toma el peón: Catalana abierta.
    Qc2 Vas a recuperarlo sin prisas.
    a6 Prepara ...b5 para conservarlo.`,
    ["Recupera c4 con la dama, o frena ...b5 con a4.", "El alfil de g2 es tu mejor pieza: mantén abierta su diagonal.", "Presiona por la columna c."]),
  opening("w", "inglesa", "Apertura Inglesa", "Apertura Inglesa",
    "Controlas el centro desde el flanco. Es una Siciliana con colores cambiados y una jugada de más.", `
    c4 La Inglesa: controlas d5 sin poner aún peones en el centro.
    e5 El negro ocupa lo que dejas.
    Nc3 Más control de d5.
    Nf6 Desarrollo.
    Nf3 Ataca e5.
    Nc6 Lo defiende.
    g3 El alfil reforzará d5 desde g2.
    d5 Abre el centro.
    cxd5 Cambias un peón lateral por uno central.
    Nxd5 Recupera.
    Bg2 Ya presionas toda la diagonal.
    Nb6 Aparta el caballo de tu alfil.
    O-O Rey seguro.
    Be7 Prepara el enroque.`,
    ["Juega d3 y saca el alfil de c1.", "Avanza a3 y b4: tu espacio está en el flanco de dama.", "La columna c es para tu torre."]),
  opening("w", "reti", "Apertura Réti", "Apertura Réti",
    "Dejas que el rival ocupe el centro y lo atacas con piezas. Lleva el nombre de Richard Réti, uno de los maestros hipermodernos.", `
    Nf3 Controlas d4 y e5 sin comprometerte.
    d5 El negro toma el centro.
    c4 La Réti: lo atacas desde el lado.
    e6 Lo sostiene.
    g3 Preparas el alfil en la gran diagonal.
    Nf6 Desarrollo.
    Bg2 Más presión sobre d5.
    Be7 Desarrollo.
    O-O Rey seguro.
    O-O También.
    b3 El otro alfil irá a b2.
    c5 El negro gana espacio.`,
    ["Alfil a b2: los dos dominarán el centro desde lejos.", "Cambia en d5 cuando te convenga abrir líneas.", "Prepara d4 o e3 según responda."]),
  opening("w", "trompowsky", "Ataque Trompowsky", "Ataque Trompowsky",
    "El alfil sale en la segunda jugada y saca al rival de su libro.", `
    d4 Centro.
    Nf6 Impide e4.
    Bg5 La Trompowsky: amenazas estropear sus peones en f6.
    e6 Evita que le doblen los peones.
    e4 Centro completo.
    h6 Pregunta al alfil.
    Bxf6 Cambias el alfil por tiempo y espacio.
    Qxf6 La dama recupera, pero sale pronto.
    Nc3 Desarrollas y controlas d5.
    d6 Frena e5.`,
    ["Dama a d2 y enroque largo es un plan natural.", "Avanza f4 y luego e5.", "El negro tiene los dos alfiles: evita abrir todo de golpe."]),
  opening("b", "dragon", "Siciliana Dragón", "Dragon Variation",
    "El alfil de g7 escupe fuego por la gran diagonal. Cada uno enroca en un lado y gana quien llega antes.", `
    e4 Centro.
    c5 Siciliana.
    Nf3 Prepara d4.
    d6 Controlas e5.
    d4 Abre.
    cxd4 Cambias peón lateral por central.
    Nxd4 Recupera.
    Nf6 Atacas e4.
    Nc3 Lo defiende.
    g6 El Dragón: tu alfil va a g7.
    Be3 Primer paso del ataque yugoslavo.
    Bg7 La gran diagonal es tuya.
    f3 Sostiene e4 e impide ...Cg4.
    O-O Rey seguro, de momento.
    Qd2 Prepara el enroque largo y Ah6.
    Nc6 Presionas d4.
    O-O-O Enroques opuestos: empieza la carrera.`,
    ["Ataca por la columna c con torre y dama.", "El sacrificio de torre en c3 es la idea clásica del Dragón.", "No te defiendas solo: contraataca siempre."]),
  opening("b", "petrov", "Defensa Petrov", "Defensa Petrov",
    "En vez de defender e5, atacas e4. Una de las defensas más sólidas contra 1.e4.", `
    e4 Centro.
    e5 Centro.
    Nf3 Ataca e5.
    Nf6 La Petrov: contraatacas e4.
    Nxe5 Toma.
    d6 Primero echas al caballo. Tomar ya en e4 es un error conocido por De2.
    Nf3 Se retira.
    Nxe4 Ahora sí recuperas el peón.
    d4 Centro.
    d5 Sostienes tu caballo avanzado.
    Bd3 Lo pone en duda.
    Nc6 Desarrollo y presión sobre d4.
    O-O Rey seguro.`,
    ["Alfil a e7 y enroque.", "Alfil a g4 para presionar el defensor de d4.", "Si tu caballo de e4 se queda, estás cómodo."]),
  opening("b", "philidor-defensa", "Defensa Philidor", "Defensa Philidor",
    "Defiendes e5 con el peón. Modesta y resistente; la estudió Philidor en el siglo XVIII.", `
    e4 Centro.
    e5 Centro.
    Nf3 Ataca e5.
    d6 La Philidor: lo defiendes con un peón.
    d4 Golpea el centro.
    exd4 Cambias para liberar tu juego.
    Nxd4 Caballo centralizado.
    Nf6 Atacas e4.
    Nc3 Lo defiende.
    Be7 Desarrollo discreto.
    Be2 Desarrollo.
    O-O Rey seguro.
    O-O También.`,
    ["Torre a e8 y alfil a f8: presionas e4.", "Busca la ruptura ...d5 cuando esté preparada.", "Tienes menos espacio: cambiar piezas te ayuda."]),
  opening("b", "alekhine", "Defensa Alekhine", "Defensa Alekhine",
    "Provocas a los peones blancos para que avancen y luego los atacas.", `
    e4 Centro.
    Nf6 La Alekhine: atacas e4 en la primera jugada.
    e5 Acepta el reto y gana espacio.
    Nd5 Saltas al centro.
    d4 Más centro.
    d6 Empiezas a demolerlo.
    Nf3 Variante moderna.
    Bg4 Clavas al defensor de d4 y e5.
    Be2 Rompe la clavada.
    e6 Sostienes el caballo.
    O-O Rey seguro.
    Be7 Preparas tu enroque.
    h3 Pregunta al alfil.`,
    ["Retira el alfil a h5 y mantén la presión.", "Ataca d4 con ...Cc6 cuando se cambie en d6.", "Los peones avanzados son fuertes si llegan, y débiles si los paras."]),
  opening("b", "pirc", "Defensa Pirc", "Defensa Pirc",
    "Dejas el centro al blanco, montas el fianchetto y golpeas después.", `
    e4 Centro.
    d6 Controlas e5.
    d4 Centro completo.
    Nf6 Atacas e4 para que lo defienda con el caballo.
    Nc3 Lo defiende.
    g6 La Pirc: el alfil a g7.
    Nf3 Variante clásica.
    Bg7 Presionas d4 desde lejos.
    Be2 Desarrollo.
    O-O Rey seguro.
    O-O También.`,
    ["Golpea con ...e5 o ...c5.", "Alfil a g4 para cambiar al defensor de d4.", "No te quedes quieto: el blanco tiene más espacio."]),
  opening("b", "qga", "Gambito de Dama aceptado", "Gambito de Dama aceptado",
    "Tomas el peón, pero no para quedártelo: ganas tiempo mientras el blanco lo recupera.", `
    d4 Centro.
    d5 Centro.
    c4 Gambito de Dama.
    dxc4 Lo aceptas.
    Nf3 Impide ...e5.
    Nf6 Impides e4 cómodo.
    e3 Prepara recuperar.
    e6 Abres paso a tu alfil.
    Bxc4 Peón recuperado.
    c5 Atacas su centro: es la idea de toda la defensa.
    O-O Rey seguro.
    a6 Preparas ...b5 con ganancia de tiempo.
    Qe2 Apoya el centro.`,
    ["Juega ...b5 y ...Ab7: tu alfil malo se vuelve bueno.", "Cambia en d4 para dejarle un peón aislado.", "Bloquea ese peón en d5 con un caballo."]),
  opening("b", "semieslava", "Defensa Semieslava", "Defensa Semieslava",
    "Un triángulo de peones en c6, d5 y e6. Sólida por fuera y explosiva por dentro.", `
    d4 Centro.
    d5 Centro.
    c4 Gambito de Dama.
    c6 Sostienes d5.
    Nf3 Desarrollo.
    Nf6 Desarrollo.
    Nc3 Presión sobre d5.
    e6 La Semieslava: triángulo completo.
    e3 Línea tranquila.
    Nbd7 Preparas ...c5 o ...e5.
    Bd3 Desarrollo.
    dxc4 Esperas a que mueva el alfil para tomar: le ganas un tiempo.
    Bxc4 Recupera.
    b5 Variante Merano: ganas otro tiempo.
    Bd3 Se retira.`,
    ["Alfil a b7 y luego ...c5: ese avance libera todo tu juego.", "Tu alfil de c8 despierta en la gran diagonal.", "Si el blanco juega e4, responde rápido en el centro."]),
  opening("b", "grunfeld", "Defensa Grünfeld", "Defensa Grünfeld",
    "Regalas el centro y lo bombardeas desde g7. Arma de Fischer y Kaspárov.", `
    d4 Centro.
    Nf6 Controla e4.
    c4 Más centro.
    g6 Preparas el fianchetto.
    Nc3 Prepara e4.
    d5 La Grünfeld: atacas el centro de inmediato.
    cxd5 Toma.
    Nxd5 Recuperas.
    e4 Centro ideal y ataque a tu caballo.
    Nxc3 Lo cambias antes de retirarte.
    bxc3 El blanco tiene un gran centro que defender.
    Bg7 Primera pieza contra d4.
    Nf3 Refuerza d4.
    c5 Segundo golpe.
    Rb1 Saca la torre de la diagonal y mira a b7.
    O-O Rey seguro.
    Be2 Desarrollo.`,
    ["Suma atacantes contra d4: ...Cc6, ...Ag4 y la dama.", "La mayoría del flanco de dama es tuya: peligrosa en el final.", "Si el centro blanco avanza, busca sus casillas débiles."]),
  opening("b", "india-dama", "Defensa India de Dama", "Defensa India de Dama",
    "Controlas e4 con el alfil del flanco de dama. Muy segura contra 1.d4.", `
    d4 Centro.
    Nf6 Controlas e4.
    c4 Espacio.
    e6 Abres paso al alfil.
    Nf3 Evita la Nimzoindia.
    b6 La India de Dama: el otro alfil también luchará por e4.
    g3 Opone su propio alfil.
    Ba6 Atacas c4: la línea moderna.
    b3 Lo defiende.
    Bb4+ Un jaque para descolocar.
    Bd2 Tapa.
    Be7 Vuelves: su alfil está peor en d2 que en b2.
    Bg2 Fianchetto.
    c6 Preparas ...d5 con apoyo.
    Bc3 Busca una diagonal mejor.`,
    ["Juega ...d5 y enroca.", "Tu alfil de a6 mantiene atado el peón de c4.", "Es una defensa de paciencia: iguala y espera."]),
  opening("b", "benoni", "Defensa Benoni", "Defensa Benoni",
    "Desequilibras desde el principio: el blanco tiene centro, tú el flanco de dama y la gran diagonal.", `
    d4 Centro.
    Nf6 Controlas e4.
    c4 Espacio.
    c5 La Benoni: invitas a avanzar.
    d5 Gana espacio.
    e6 Atacas la punta de la cadena.
    Nc3 Sostiene d5.
    exd5 Cambias.
    cxd5 Mantiene el peón avanzado.
    d6 Lo frenas.
    e4 Centro fuerte.
    g6 Tu alfil a la gran diagonal.
    Nf3 Desarrollo.
    Bg7 La pieza clave de tu posición.
    Be2 Desarrollo.
    O-O Rey seguro.
    O-O También.`,
    ["Torre a e8: presiona e4.", "Avanza ...a6 y ...b5: tu mayoría está en el flanco de dama.", "Vigila el avance e5 del blanco."]),
  opening("b", "benko", "Gambito Benko", "Gambito Benko",
    "Un peón a cambio de presión duradera por las columnas a y b. El raro gambito que también funciona en el final.", `
    d4 Centro.
    Nf6 Controlas e4.
    c4 Espacio.
    c5 Como en la Benoni.
    d5 Avanza.
    b5 El Gambito Benko: atacas la base.
    cxb5 Acepta.
    a6 Ofreces otro para abrir la columna.
    bxa6 Toma.
    g6 Sin prisa por recuperar: primero el alfil.
    Nc3 Prepara e4.
    Bxa6 Recuperas uno y controlas f1.
    e4 Centro.
    Bxf1 Le quitas el enroque.
    Kxf1 El rey tendrá que caminar.
    d6 Frenas e5.
    Nf3 Desarrollo.`,
    ["Alfil a g7, enroque y torres a a8 y b8.", "Presiona a2 y b2 toda la partida.", "No temas cambiar damas: tu presión sigue."]),
  opening("b", "holandesa", "Defensa Holandesa", "Defensa Holandesa",
    "Tomas e4 con el peón de f desde la primera jugada y miras al flanco de rey.", `
    d4 Centro.
    f5 La Holandesa: controlas e4 a la fuerza.
    g3 El alfil defenderá bien desde g2.
    Nf6 Más control de e4.
    Bg2 Gran diagonal.
    g6 Variante de Leningrado: tú también tendrás tu alfil.
    Nf3 Desarrollo.
    Bg7 Gran diagonal.
    O-O Rey seguro.
    O-O También.
    c4 Gana espacio.
    d6 Preparas ...e5.
    Nc3 Desarrollo.`,
    ["El plan es ...e5: prepáralo con ...De8 o ...Cc6.", "Cuidado con la diagonal a2-g8 y la casilla e6.", "Con el centro cerrado, avanza en el flanco de rey."]),
  opening("b", "budapest", "Gambito Budapest", "Budapest Gambit",
    "Entregas e5 en la segunda jugada y recuperas el peón con piezas activas. Lleno de trampas.", `
    d4 Centro.
    Nf6 Controlas e4.
    c4 Espacio.
    e5 El Gambito Budapest.
    dxe5 Acepta.
    Ng4 Vas a recuperar el peón.
    Bf4 Lo defiende.
    Nc6 Segundo atacante.
    Nf3 Segundo defensor.
    Bb4+ Jaque y desarrollo.
    Nbd2 Tapa con el caballo.
    Qe7 Tercer atacante de e5.
    e3 Deja que lo tomes.
    Ngxe5 Peón recuperado.
    Nxe5 Cambia.
    Nxe5 Recuperas con buena pieza central.
    Be2 Desarrollo.`,
    ["Enroca y juega ...d6.", "Cambia en d2 si te conviene quitarle la pareja de alfiles.", "Activa las torres por la columna e."]),
];
