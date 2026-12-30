# Deuda técnica

### T1. Sin pruebas de interfaz · HIGH
- **Prueba:** los 48 tests cubren `lib/`. Los recorridos completos se han hecho con scripts temporales que no están en el repositorio. `pages.yml` publica sin mirar ninguna pantalla.
- **Impacto:** un rediseño toca todas las pantallas.
- **Solución:** incorporar los recorridos al proyecto antes de empezar.

### T2. Datos en un solo dispositivo · HIGH
- **Prueba:** todo está en IndexedDB; la copia es manual (`lib/backup.ts`).
- **Impacto:** perder el móvil es perder análisis, variantes y progreso. Las partidas de Chess.com sí se recuperan.
- **Solución:** aviso periódico para guardar la copia. Sincronizar entre dispositivos exigiría un servidor y una decisión tuya.

### T3. Sin ESLint · LOW
- **Prueba:** hay comentarios `eslint-disable` y ninguna configuración.
- **Solución:** añadirlo con las reglas de React.

### T4. `apps/api` heredado · LOW
- **Prueba:** 21 archivos de Python sin uso ni actualizaciones en un repositorio público.
- **Solución:** retirarlo si lo apruebas. Seguiría en el historial de git.

### T5. Dependencias con versión mayor nueva · LOW
- **Prueba:** Tailwind 3.4 (hay 4.3) y TypeScript 5.9 (hay 7.1). Ninguna vulnerabilidad conocida.
- **Solución:** no mezclarlo con el rediseño.

### T6. Cierre del navegador sin explicar · LOW
- **Prueba:** dos cierres al arrancar durante las pruebas automáticas; ninguno en 124 repeticiones.
- **Solución:** vigilarlo en las pruebas permanentes.

## Resuelto en 0.3.0

- La partida contra el motor se perdía al cerrar la app.
- La cuenta se consultaba como mucho una vez por hora.
