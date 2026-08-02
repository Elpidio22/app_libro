# Backlog maestro

## BUG-005 — La pausa y reanudación no estaban disponibles claramente durante una sesión activa

Estado: resuelto en WP-11.

Evidencia:

- Rama: `fix/wp-11-session-pause-resume`.
- Commit funcional: `1448b2f fix: permitir pausar y reanudar sesiones de lectura`.
- Commit documental previo: `4e3bdc2 docs: registrar resultado de WP-11`.
- Commit documental de validación física previa: `2004e4b docs: cerrar validación física de WP-11`.
- Tests: 16 suites y 271 tests aprobados.
- Lint: aprobado.
- `git diff --check`: aprobado.
- Preview actualizada en sitio con `adb install -r`.
- Package validado: `com.elpidioluna.mibiblioteca.preview`.
- Datos, SQLite, preferencias y portadas conservados.
- Pausa, reanudación y detención verificadas manualmente.
- Cierre y reapertura de la app conservaron la sesión pausada y el mismo tiempo efectivo.
- Sesión de prueba descartada sin guardar datos falsos.
- Libro sintético de prueba eliminado por UI segura.
- Producción y Dev intactas.

Próximo paquete:

- WP-12 — Acción principal y jerarquía visual del detalle del libro.

## UX-003 — La acción principal del detalle no coincidía con la acción real

Estado: implementado en WP-12; pendiente de validación física.

Evidencia:

- Rama: `fix/wp-12-book-detail-primary-action`.
- Commit funcional: `3ca2533 fix: alinear acción principal del detalle con las sesiones`.
- La barra fija anterior fue eliminada.
- `Iniciar sesión de lectura` ahora ejecuta el flujo real existente del Centro de lectura.
- `Ver centro de lectura` queda separado como navegación secundaria por scroll.
- Se preserva la lógica de sesiones de WP-11.
- Tests: 16 suites y 275 tests aprobados.
- Lint: aprobado.
- `git diff --check`: aprobado.

## UI-005 — La barra fija inferior dominaba y podía tapar contenido

Estado: implementado en WP-12; pendiente de validación física.

Evidencia:

- Rama: `fix/wp-12-book-detail-primary-action`.
- Commit funcional: `3ca2533 fix: alinear acción principal del detalle con las sesiones`.
- La acción primaria se integró dentro del bloque de Progreso cuando no hay sesión activa.
- Durante una sesión activa o pausada se muestra un controlador compacto inferior.
- El contenido agrega compensación inferior dinámica y respeta safe area.
- Las acciones táctiles mantienen tamaño mínimo de 44 px.

Próximo paquete:

- WP-12A — Compilación e instalación de Dev para validación funcional y visual en dispositivo.
