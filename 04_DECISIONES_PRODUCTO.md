# Decisiones de producto

## Sesiones de lectura — Pausa y reanudación

Decisiones registradas en WP-11:

- Pausar congela el tiempo efectivo sin cerrar la sesión.
- Reanudar continúa la misma sesión y conserva UUID, ID y acumulado.
- El tiempo pausado no interviene en duración ni velocidad.
- Detener puede ejecutarse tanto desde una sesión activa como desde una sesión pausada.
- Una sesión pausada debe sobrevivir al cierre y reapertura de la app.

Validación física:

- La sesión pausada sobrevivió a `force-stop` y reapertura de Preview.
- El tiempo efectivo se conservó en `09:14` antes y después de la recuperación.
- Al reanudar, la misma sesión avanzó hasta `09:21`.
- El descarte eliminó el cronómetro de prueba sin modificar progreso ni registrar datos falsos.

## Detalle del libro — Acción principal y jerarquía visual

Decisiones registradas en WP-12:

- Iniciar una sesión de lectura y navegar al Centro de lectura son acciones distintas.
- `Iniciar sesión de lectura` debe ejecutar una sesión real, no un desplazamiento visual.
- `Ver centro de lectura` queda como acción secundaria de navegación por scroll.
- No debe existir una barra fija dominante cuando no hay sesión activa.
- Durante una sesión activa o pausada puede mostrarse un controlador compacto inferior.
- El controlador compacto reutiliza las acciones reales de WP-11: pausar, reanudar y detener.
- El controlador compacto no debe tapar contenido crítico; el detalle debe compensar el espacio inferior.
- La ficha debe respetar safe area, teclado y tamaños táctiles mínimos.

Validación pendiente:

- Confirmar el comportamiento visual e interactivo en dispositivo dentro de WP-12A.
