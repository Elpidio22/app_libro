# Backlog maestro

## BUG-005 — La pausa y reanudación no estaban disponibles claramente durante una sesión activa

Estado: validado físicamente parcial en WP-11; pendiente de cierre total.

Evidencia:

- Rama: `fix/wp-11-session-pause-resume`.
- Commit funcional: `1448b2f fix: permitir pausar y reanudar sesiones de lectura`.
- Commit documental previo: `4e3bdc2 docs: registrar resultado de WP-11`.
- Tests: 16 suites y 271 tests aprobados.
- Lint: aprobado.
- `git diff --check`: aprobado.
- Preview actualizada en sitio con `adb install -r`.
- Package validado: `com.elpidioluna.mibiblioteca.preview`.
- Datos, SQLite, preferencias y portadas conservados.
- Pausa, reanudación y detención verificadas manualmente.
- Sesión de prueba descartada sin guardar datos falsos.
- Producción y Dev intactas.

Pendiente para marcar como resuelto:

- Verificar explícitamente que cerrar y reabrir la aplicación conserva la sesión pausada y el mismo tiempo.
