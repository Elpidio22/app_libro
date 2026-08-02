# Decisiones de producto

## Dev — Recuperación limitada de datos sintéticos instalados

Decisiones registradas en INT-DEV-001 / ENV-DEV-001:

- La variante Dev puede recuperar UUID inválidos de sesiones sintéticas antiguas cuando bloquean la migración estricta.
- La recuperación está prohibida en Producción, Preview y Scanner Test.
- La recuperación solo puede tocar `sesiones_lectura.uuid`.
- Los demás campos de sesión, libros, progreso, estadísticas, portadas, etiquetas y notas deben permanecer intactos.
- Si la base contiene corrupción distinta de UUID nulos, vacíos o duplicados, la migración debe seguir fallando de forma segura.
- La recuperación debe ejecutarse dentro de la transacción exclusiva de migración y ser idempotente.

## Scanner ISBN — Validación visual asistida por OCR local

Decisiones registradas en INT-DEV-001 / WP-10D:

- El decoder de barras y el OCR son fuentes independientes.
- El OCR no sustituye al decoder; lo valida visualmente antes de consultar catálogos.
- El OCR debe ejecutarse localmente en Android con modelo embebido en la APK.
- No se permite OCR remoto ni envío de imágenes a servidores.
- La imagen temporal usada para OCR debe descartarse al finalizar, incluso si el OCR falla.
- Un `MATCH` no consulta automáticamente: el usuario confirma la búsqueda.
- Una `DISCREPANCY` debe mostrar el ISBN escaneado y el ISBN impreso detectado, y exigir elección explícita.
- Un resultado `UNCERTAIN`, `AMBIGUOUS` o `ERROR` debe conservar la salida manual como fallback seguro.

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
