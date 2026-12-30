# Análisis de los repositorios propuestos

Descargados y leídos el 30 de diciembre de 2026 fuera del proyecto. **No se ha instalado ni ejecutado ninguno**, así que lo que sigue sale de su código y su documentación, no de probarlos.

| Repositorio | Para qué sirve | IA | Móvil | Claude Code | Mantenimiento | Licencia | Decisión |
|---|---|---|---|---|---|---|---|
| pbakaus/impeccable | Criterio de diseño y 63 reglas automáticas | Skill; el detector no usa IA | Web adaptable | Sí | Muy activo, 133.846 estrellas | Apache-2.0 | **Usar** |
| ItsAnhReal/ui-audit | Mide diseño en todos los anchos con Playwright | Skill opcional | Anchos de móvil | Sí | Alfa 0.1.0, octubre 2026, amplia batería de tests | MIT | **Adaptar la idea** |
| nativardi/codebase-doctor | Auditoría de código con verificación | Varios agentes | No aplica | Sí | Octubre 2026 | MIT | Reserva, una sola vez |
| shadcn/improve | Audita y escribe planes | Skill | No aplica | Sí | Septiembre 2026, 12.356 estrellas | MIT | Inspiración |
| keyvnchristian/pixelproof | Copiar un diseño al píxel | Skill | Sí | Sí | Octubre 2026 | MIT | Inspiración |
| DeHor-Labs/visual-eyes | Capturas para el asistente | Skill | Tres tamaños | Sí | Septiembre 2026 | MIT | Rechazar: duplicado |
| scottkw/ui-audit-skill | Diagnóstico, rediseño y verificación | Skill | Sí | Sí | Parado desde marzo | MIT | Rechazar: exige otros dos plugins |
| christoferchan/design-audit-skill | Capturas con Maestro y Figma | Skill | Apps nativas | Sí | Parado desde abril | MIT | Rechazar: pensado para simuladores |
| pekka-lab/deep-audit | Revisión completa que se corrige sola | Skill | Sí | Sí | Parado desde abril, sin tests | MIT | Rechazar: cambia cosas sin aprobación |
| neonwatty/useful-loops | Ciclos automáticos de mejora | Comandos | No | Sí | Mayo 2026 | MIT | Rechazar |
| Emasoft/code-auditor-agent | Revisión con muchos agentes | Enjambre de Opus | No | Sí | Junio 2026, muy probado | MIT | Rechazar: excesivo aquí |
| SorenthunderTopaz/resocket-pixeljury | Dice ser un revisor visual | No | No | No | Un solo archivo | Sin licencia | **Rechazar** |

## Motivos que conviene conocer

- **useful-loops** incluye en su ciclo `git push` y `gh pr merge --squash` (`references/common-lifecycle.md`). En EloUp, fusionar en `main` publica la app: se saltaría tu aprobación.
- **resocket-pixeljury** no contiene lo que anuncia: es un programa C++ de ejemplo guardado como `initial.html`. Sin licencia y sin función.
- **impeccable:** la copia que ya tienes como skill trae las normas, pero no el detector ni sus guías.
- shadcn/improve no depende de shadcn/ui; aun así, instalar una librería de componentes no aporta nada aquí.

## Conjunto mínimo recomendado

1. **impeccable** como criterio de diseño. Ya disponible.
2. **Un script propio con Playwright** dentro del proyecto: carga partidas de ejemplo, recorre las pantallas en cinco tamaños y falla si hay desborde, botones pequeños o poco contraste. Es lo que se ha usado en esta auditoría y conoce los datos de EloUp.
3. **Vitest**, que ya cubre la lógica.

Solo añade `playwright-core` como dependencia de desarrollo. No va en la app.
