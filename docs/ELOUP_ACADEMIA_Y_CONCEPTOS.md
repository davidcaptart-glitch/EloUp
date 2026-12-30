# Academia completa y reconocimiento de conceptos: fase 0

**Estado:** la Academia de doce áreas está hecha en la 0.5.0 (parte de las fases 3, 4, 5 y 7). El reconocedor para los dos jugadores está en la 0.6.0 (fase 1 y casi toda la 2: falta ver desde cada lección tus partidas con ese concepto). El repaso espaciado (6) y el estilo de los rivales (8) siguen pendientes. Las tablas de abajo describen el punto de partida.

**Decisión fija: sin IA.** Las explicaciones salen de reglas, de textos escritos y revisados, y de las líneas de Stockfish. No hay chat. Las preguntas del tipo «¿por qué?» se resuelven con botones en cada jugada.

## A. Qué hay hoy

```
Chess.com / PGN → partida → Stockfish (cada jugada, los dos bandos) → gravedad y tipo de jugada
                                                                    → tema del error (solo míos) → coach, ejercicios
Academia (67 lecciones) → mini partidas
```

Todo ocurre en el móvil: Next.js estático, IndexedDB y Stockfish Lite en un worker.

## B. Qué se reutiliza

| Pieza | Sirve para |
| --- | --- |
| `analyses` guarda, de **cada jugada de ambos**, evaluación antes y después, mejor línea y respuesta | Reconocer conceptos sin volver a analizar |
| `tactics.ts`: doble ataque, clavada, enfilada, descubierta, pasillo, mate y pieza gratis, con prueba en la línea del motor | Núcleo del reconocedor |
| `quality.ts` | Calidad de la jugada, separada del concepto |
| `academy.ts`: 37 aperturas, 16 motivos, 14 finales y planes | Primeras lecciones de la taxonomía |
| `Guided`, `OpeningTrainer` | Practicar, rectificar y jugar contra la posición |
| `exercises` y `attempts` | Repaso espaciado y medir si se ha aprendido |
| Libro de 3167 aperturas con nombre | Reconocer aperturas |

## C. Qué falta

1. Los conceptos solo se buscan en **mis errores**: no en mis aciertos ni en las jugadas del rival.
2. No hay una lista única de conceptos. Los temas del coach y las lecciones tienen identificadores distintos.
3. Nada explica la relación entre mi jugada y la respuesta.
4. No se reconocen estructuras de peones, desviación, eliminación del defensor, jaque doble ni mates con nombre.
5. Las lecciones no tienen nivel, requisitos, errores habituales ni forma de defenderse.
6. Las aperturas se reconocen por orden de jugadas, así que se escapan las transposiciones.
7. Los errores del rival no se confirman con la segunda búsqueda, más profunda, que sí tienen los míos.

## D. Arquitectura recomendada

```
analyses (ya existe)
   ↓
concepts/detect.ts     funciones puras: (posición, jugada, líneas) → detecciones con pruebas
   ↓
concepts/exchange.ts   une mi jugada con la respuesta: visto, no visto, aprovechado, defendido
   ↓
concepts/words.ts      frases a partir de las pruebas, en tres niveles de detalle
   ↓
Partida · ¿Qué me perdí? · Coach · Academia
```

- **`concepts/taxonomy.ts`** es la única lista: identificador, nombre, área, subárea, nivel, requisitos, qué prueba exige y lección. Academia, coach y ejercicios apuntan a ella.
- **Detección:** concepto, bando, jugada, casillas, línea que lo prueba, método y certeza. Una jugada puede tener varias y una detección puede abarcar varias jugadas.
- **Certeza en tres grados, sin porcentajes inventados.** *Confirmado*: la línea del motor lo demuestra o es un hecho del tablero. *Probable*: el patrón está, pero la ganancia no se demuestra. *Nada*: no se muestra etiqueta.
- **La intención del jugador no se puede saber.** Se dirá «esta jugada ataca la torre y el rey», no «quería atacar».

### Qué se puede reconocer con seguridad

| Nivel | Conceptos |
| --- | --- |
| Fiable con reglas | Doble ataque, clavadas, enfilada, descubierta, jaque doble, pasillo, mates con nombre, pieza atrapada, estructuras de peones, columnas abiertas, regla del cuadrado, oposición, Lucena y Philidor |
| Posible, con más trabajo | Desviación, atracción, eliminación del defensor, sobrecarga, interferencia, jugada intermedia, sacrificio de calidad, puesto avanzado, ruptura |
| No prometo etiquetarlo en partidas | Iniciativa, profilaxis, coordinación, sacrificio posicional, fortalezas. Se enseñan en la Academia |

## Las 12 áreas de la Academia

| Área | Hoy | Primera ampliación |
| --- | --- | --- |
| 1 Fundamentos | Vocabulario | Tablero, piezas, reglas especiales, notación |
| 2 Táctica | 8 lecciones | Desviación, atracción, sobrecarga, interferencia, intermedia, pieza atrapada, rayos X |
| 3 Estrategia | 2 | Peor pieza, espacio, cambios, planificación |
| 4 Aperturas | 37 | Principios, ideas de ambos bandos, trampas |
| 5 Juego medio | — | Ataque al enroque, defensa activa, simplificar |
| 6 Finales | 10 | Triangulación, Vancura, alfil bueno y malo, dama contra peón |
| 7 Cálculo | — | Jaques, capturas y amenazas; jugadas candidatas |
| 8 Peones | 2 | Doblados, retrasado, colgantes, cadena, mayoría |
| 9 Profilaxis | — | Casillas débiles, prevenir el plan rival |
| 10 Patrones | 8 mates | Damiano, Morphy, redes de mate |
| 11 Competición | Avisos de reloj del coach | Reloj, jugar con ventaja y con desventaja |
| 12 Historia | — | Partidas históricas en PGN con comentarios propios |

Cada lección sigue un recorrido: **aprende → observa → experimenta → practica → aplica → domina**. «Experimenta» permite cambiar cualquier jugada y ver la respuesta del motor. «Aplica» enseña posiciones de tus partidas con ese concepto.

Una lección no se publica sin posición legal, línea comprobada por Stockfish en los tests, error habitual y ejercicio. Los textos son originales. Las jugadas de una partida se pueden usar; los comentarios de otros autores, no.

## E. Cambios en la base de datos

Una versión nueva (3), que solo añade:

- `concepts`: detecciones por partida, con la versión del reconocedor. Es una copia que se puede recalcular. Hace falta para ver tendencias en cientos de partidas sin recorrerlas cada vez.
- `progress`: lección, paso alcanzado y próximo repaso. Sustituye a la lista de lecciones completadas, que se conserva y se migra.

No hacen falta las otras entidades propuestas (`MissedOpportunity`, `ConceptEvidence`, `ConceptExplanation`…): son campos de una detección o se calculan al mostrarla. Las lecciones van en el código, con tipos y tests.

## F. Fases

Cada fase se publica como una versión, con sus tests y sus novedades.

| Fase | Contenido | Depende de |
| --- | --- | --- |
| 1 | Taxonomía, reconocedor de los conceptos fiables para **los dos jugadores**, explicación de jugada y respuesta en la partida | — |
| 2 | «¿Qué me perdí?» y enlace de cada concepto con su lección, ida y vuelta | 1 |
| 3 | Recorrido de seis pasos, «¿y si…?», fundamentos y táctica completa | 1 |
| 4 | Peones, estrategia, juego medio y cálculo | 3 |
| 5 | Finales y aperturas ampliados, transposiciones | 3 |
| 6 | Progreso por concepto, repaso espaciado y curso adaptado a tu nivel | 2, 3 |
| 7 | Historia y competición | 3 |
| 8 | Estilo de los rivales, con el número de partidas usadas a la vista | 6 |

## G. Riesgos

- **Etiquetas falsas.** Es el mayor. Cada concepto tendrá posiciones donde debe aparecer y donde no, y mediremos los fallos con partidas reales antes de publicarlo.
- **Coste en el móvil.** Reconocer no usa el motor, pero no está medido. Confirmar errores del rival sí añade búsquedas y batería: solo se haría en los graves.
- **Demasiado texto.** Una frase por jugada; el resto, al tocar.
- **Contenido.** Cientos de lecciones buenas no se hacen de una vez. Se amplía por versiones.
- **«Toda la teoría»** no tiene final. El objetivo es cubrir las 12 áreas y seguir ampliando.

## H. Primer alcance recomendado

La fase 1 con diez conceptos: doble ataque, clavada, enfilada, descubierta, jaque doble, eliminación del defensor, desviación, pasillo, mates con nombre y estructuras básicas de peones.

Está lista cuando:

- cada concepto tiene al menos tres posiciones a favor y tres en contra;
- ninguna detección se atribuye al bando equivocado;
- hay un informe de falsos positivos sobre partidas reales;
- la revisión muestra, por jugada, qué hizo cada uno y cómo respondió el otro;
- todo lo que ya funciona sigue pasando sus pruebas.
