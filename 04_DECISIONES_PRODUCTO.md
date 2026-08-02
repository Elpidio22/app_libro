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
