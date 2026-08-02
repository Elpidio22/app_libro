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

- Confirmar el comportamiento visual e interactivo en dispositivo dentro de WP-12I o el paquete físico que corresponda.

## Detalle del libro — Arquitectura compartida de sesiones

Decisiones registradas en WP-12H:

- La ficha del libro y el Centro de lectura deben consumir una única instancia compartida de control de sesión por pantalla.
- La verdad persistente continúa siendo SQLite mediante las funciones existentes de sesiones; no se duplica escritura ni se modifica el esquema.
- La verdad visual de sesión activa, pausada, cronómetro, modal de cierre y bloqueo de acciones vive en `useReadingSessionController`.
- El Centro de lectura recibe el controlador como dependencia explícita y queda enfocado en presentación, formularios e historial.
- No se permite comunicación de sesión mediante `ref` imperativa, `forwardRef`, `useImperativeHandle` ni callbacks manuales de sincronización visual.
- Inicio, pausa, reanudación y detención deben pasar por el mismo controlador compartido tanto desde el resumen como desde el Centro de lectura.
- Debe existir un único temporizador por ficha; el temporizador no debe duplicarse entre componentes.
- El controlador compacto inferior debe compensar el contenido con altura medida por `onLayout`, no con una constante fija.
- La validación automatizada de WP-12H habilita el siguiente gate; la validación física sigue pendiente.
