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
