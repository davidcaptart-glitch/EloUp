# EloUp — Hoja de ruta

> Documento de la auditoría inicial. La arquitectura cambió después: ver [ELOUP_STATUS.md](ELOUP_STATUS.md).

| Fase | Contenido | Complejidad | Riesgo principal |
|---|---|---|---|
| 0 | Auditoría | Completada | — |
| 1 | Base fiable y PWA | Alta | Migrar datos y Next.js |
| 2 | Inteligencia del jugador | Alta | Precisión de los detectores |
| 3 | Aprendizaje adaptativo | Alta | Calidad de la priorización |
| 4 | Coach IA | Media-alta | Respuestas sin fundamento |
| 5 | Academia, aperturas y progreso | Alta | Volumen de contenido |
| 6 | Validación | Media | Historiales grandes |

## Fase 1 — Propuesta

Cada paso termina con sus tests y la app funcionando.

1. **Arranque.** Dependencias completas, comando único en Windows, `STOCKFISH_PATH`, detección de la instalación de winget, base de tests e integración continua.
2. **Seguridad.** Next.js a una versión con parches (15.5.28 o posterior), FastAPI/Starlette actualizados, API bajo el mismo origen, errores sin claves.
3. **Datos.** Migraciones numeradas con copia previa; ratings, variante, PGN original e historial de análisis.
4. **Sincronización.** Estado por mes, reintentos y recuperación de meses fallidos.
5. **Motor y clasificación.** Validación de FEN, recuperación del motor, caché coherente, mates y probabilidad de victoria.
6. **Jobs persistentes.** Reanudar tras un reinicio, sin duplicados ni procesos huérfanos.
7. **Ejercicios.** Reparación mínima: que se resuelvan, sean tuyos y se registren. El rediseño queda para la Fase 3.
8. **PWA e interfaz.** Marca EloUp, manifest, iconos, service worker, navegación común y tablero adaptable.
9. **Biblioteca.** Filtros por fecha, rival y resultado.

### Criterios de aceptación

- Una instalación limpia arranca en Windows con un comando.
- Tras un fallo en cualquier mes, la siguiente sincronización recupera sus partidas.
- Ninguna jugada igual a la mejor del motor se clasifica como error.
- Al matar el servidor durante un análisis, el job continúa al reiniciar y no quedan procesos.
- Un FEN inválido devuelve un error y el motor sigue disponible.
- Un ejercicio propio y otro de Lichess se resuelven y quedan registrados.
- EloUp se instala en Android, iPhone y escritorio, y no desborda a 375 px.
- No quedan avisos críticos ni altos aplicables en las dependencias.

### Decisiones que requieren aprobación

- Actualización mayor de Next.js.
- Reclasificación de las jugadas ya analizadas, si existen.
- Acceso móvil privado con Tailscale Serve.

## Fase 2 — Inteligencia del jugador
Conjunto de posiciones etiquetadas; corrección de detectores; debilidades con frecuencia, gravedad, recurrencia, tendencia y confianza; perfil y dashboard con rating real; estadísticas por apertura.
**Hecho cuando** cada diagnóstico muestre sus partidas y su nivel de confianza, y un error aislado no genere una debilidad.

## Fase 3 — Aprendizaje adaptativo
Ejercicios unificados, seis tipos, repetición espaciada, plan de aprendizaje explicado y uso sin conexión.
**Hecho cuando** los fallos vuelvan antes que los aciertos y los resultados cambien las prioridades.

## Fase 4 — Coach IA
Proveedores intercambiables, contexto construido en el servidor, conversaciones guardadas, validación de jugadas citadas y enlace al tablero.
**Hecho cuando** un conjunto de preguntas de prueba no produzca jugadas ni evaluaciones ajenas al motor.

## Fase 5 — Academia, aperturas y progreso
Motor de lecciones antes que contenido; árbol y repertorio desde tus partidas; progreso que separa métricas del motor y del entrenamiento e indica el tamaño de muestra.

## Fase 6 — Validación
Pruebas de extremo a extremo, historial de miles de partidas, recuperación, seguridad, rendimiento y dispositivos reales.
