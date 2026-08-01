# Decisiones de producto

## Sesiones de lectura — Pausa y reanudación

Decisiones registradas en WP-11:

- Pausar congela el tiempo efectivo sin cerrar la sesión.
- Reanudar continúa la misma sesión y conserva UUID, ID y acumulado.
- El tiempo pausado no interviene en duración ni velocidad.
- Detener puede ejecutarse tanto desde una sesión activa como desde una sesión pausada.
- Una sesión pausada debe sobrevivir al cierre y reapertura de la app.

Nota:

- La supervivencia tras cierre/reapertura queda como criterio obligatorio pendiente de confirmación física para cerrar completamente `BUG-005`.
