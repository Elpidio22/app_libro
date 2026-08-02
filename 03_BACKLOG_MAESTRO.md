# Backlog maestro

## ENV-DEV-001 — Base sintética Dev bloqueada por UUID inválidos de sesiones

Estado: resuelto y validado en Dev.

Evidencia:

- Rama integrada: `integration/dev-next`.
- Commit funcional: `60ab20a fix: recuperar UUID sintéticos inválidos solo en Dev`.
- La recuperación se limita a `extra.appVariant === "development"`.
- Solo modifica `sesiones_lectura.uuid` cuando el valor es nulo, vacío o duplicado.
- No modifica libros, progreso, fechas, estadísticas, portadas, etiquetas, notas ni tiempos de lectura.
- Producción, Preview y Scanner Test conservan el bloqueo seguro ante bases incompatibles.
- Pruebas dirigidas: `database.test.js` y `reading-sessions.test.js` aprobadas.
- Suite integrada posterior: 19 suites y 310 tests aprobados.
- Validación física WP-12J: Dev abrió correctamente con `com.elpidioluna.mibiblioteca.dev` y Biblioteca cargó 23 libros sin error fatal de SQLite.

## SCANNER-001 — El decoder de cámara podía devolver un ISBN válido pero incorrecto

Estado: implementado pero pendiente de ajustes.

Evidencia:

- Rama integrada: `integration/dev-next`.
- Commit JS/UI: `2cae2bc feat: validar ISBN impreso con OCR local`.
- Commit nativo complementario: `b03b6d3 fix: incluir implementacion Android del OCR local`.
- Módulo local: `modules/expo-isbn-ocr`.
- OCR local Android con ML Kit `com.google.mlkit:text-recognition:16.0.1`.
- Sin OCR remoto y sin envío de imágenes a internet.
- La búsqueda bibliográfica no se dispara automáticamente.
- Estados cubiertos: `MATCH`, `DISCREPANCY`, `UNCERTAIN`, `AMBIGUOUS`, `ERROR`, `CANCELED`.
- Pruebas dirigidas OCR/scanner/ISBN: 6 suites y 52 tests aprobados.
- Suite integrada posterior: 19 suites y 310 tests aprobados.

Pendiente físico:

- Validación física WP-12J ejecutada en Dev con cuatro libros reales.
- Barcode correcto en 3 de 4 libros: `9789874863331`, `9789871093175`, `9789807716284`.
- Caso crítico `Cómo ser un estoico` con ISBN impreso `9789878318424` siguió detectando ISBN incorrectos (`9788879532136` y `9788479532536`).
- OCR local falló en los casos observados y no corrigió el ISBN impreso.
- La búsqueda bibliográfica no se disparó automáticamente.
- El flujo permitió reescaneo e ingreso manual.
- El usuario evaluó el scanner como usable “al 80%”, pero no cerrado porque “tendria que poder detectar todos los libros”.
- La comparación barcode/OCR y la discrepancia no fueron suficientemente claras para el usuario.
- Problema UX confirmado: después de escanear el layout queda descuadrado y `Corregir manualmente` queda casi debajo del menú inferior.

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

## UX-003 — La acción principal del detalle no coincidía con la acción real

Estado: resuelto funcionalmente; pendiente de ajuste visual de ubicación y jerarquía.

Evidencia:

- Rama funcional: `fix/wp-12-book-detail-primary-action`.
- Commit funcional: `3ca2533 fix: alinear acción principal del detalle con las sesiones`.
- Auditoría posterior: `abb5dd3 docs: verificar arquitectura posterior a WP-12`.
- Consolidación arquitectónica: `5b8ffab refactor: unificar control de sesiones en detalle y centro`.
- Gate posterior: WP-12I con veredicto `VERDE`.
- La barra fija anterior fue eliminada.
- `Iniciar sesión de lectura` ejecuta el flujo real existente del Centro de lectura.
- `Ver centro de lectura` queda separado como navegación secundaria por scroll.
- Se preserva la lógica de sesiones de WP-11.
- Tests dirigidos WP-12I: 4 suites y 118 tests aprobados.
- Suite completa WP-12I: 16 suites y 277 tests aprobados.
- Lint: aprobado.
- Typecheck: aprobado con alcance limitado para `.js`.
- `git diff --check`: aprobado.
- Validación física WP-12J en Dev: `Ver centro de lectura` solo hizo scroll y `Iniciar sesión de lectura` inició una sesión real.
- Observación del usuario: la acción es clara al llegar a Progreso, pero sigue demasiado abajo y no tiene suficiente visibilidad inmediata al abrir el detalle.
- Ajuste pendiente: revisar ubicación de `Iniciar sesión de lectura` y renombrar `Lectura activa` cuando no hay sesión a `Sesión de lectura` o equivalente.

## UI-005 — La barra fija inferior dominaba y podía tapar contenido

Estado: no cerrado; funcionalmente mejorado pero pendiente de ajuste visual.

Evidencia:

- Rama funcional WP-12: `fix/wp-12-book-detail-primary-action`.
- Commit funcional WP-12: `3ca2533 fix: alinear acción principal del detalle con las sesiones`.
- Rama de consolidación: `refactor/wp-12h-session-architecture`.
- Commit funcional WP-12H: `5b8ffab refactor: unificar control de sesiones en detalle y centro`.
- Gate WP-12I: `VERDE`.
- La acción primaria se integró dentro del bloque de Progreso cuando no hay sesión activa.
- Durante una sesión activa o pausada se muestra un controlador compacto inferior.
- La compensación inferior ya no usa el fijo `128`; usa altura medida por `onLayout`.
- El safe area se aplica dentro del controlador compacto y no se suma dos veces manualmente al contenido.
- Las acciones táctiles mantienen tamaño mínimo de 44 px.
- Validación física WP-12J en Dev: la barra antigua fue eliminada y el controlador activo/pausado funciona.
- Problema confirmado por el usuario: el controlador activo sigue siendo alto, dominante y transparente; se superpone visualmente al contenido y deja ver tarjetas/textos por detrás.
- Sin sesión no se observó hueco inferior exagerado.
- El teclado se comportó de forma aceptable.
- Ajuste pendiente: fondo opaco, menor altura, estado/cronómetro más compactos y validación visual del estado pausado.

## ARCH-001 — Estado visual de sesión duplicado entre detalle y Centro de lectura

Estado: corregido en WP-12H.

Evidencia:

- Commit funcional: `5b8ffab refactor: unificar control de sesiones en detalle y centro`.
- El detalle y `BookReadingCenter` consumen una única instancia de `useReadingSessionController`.
- Se eliminó la copia local `readingSession`.
- Se eliminó `onSessionStateChange`.
- WP-12I confirmó una sola fuente visual por pantalla.

## ARCH-002 — Comunicación imperativa y sincronización manual entre detalle y Centro

Estado: corregido en WP-12H.

Evidencia:

- Commit funcional: `5b8ffab refactor: unificar control de sesiones en detalle y centro`.
- Se eliminaron `readingCenterRef`, `forwardRef` y `useImperativeHandle`.
- La API actual es explícita: `<BookReadingCenter book={libro} sessionController={sessionController} />`.
- WP-12I confirmó ausencia de refs imperativas en `src`.

## TECH-001 — Código y estilos obsoletos posteriores a WP-12

Estado: corregido en WP-12H.

Evidencia:

- Commit funcional: `5b8ffab refactor: unificar control de sesiones en detalle y centro`.
- Se retiraron `contentWithBottomAction` y `editContent`.
- WP-12I no encontró restos funcionales activos de la barra inferior anterior.

## Próximo paquete

WP-12K — Ajuste visual único posterior a validación Dev.

Condiciones:

- Partir de `integration/dev-next`.
- No cerrar `SCANNER-001` hasta repetir validación física.
- Corregir jerarquía de `Iniciar sesión de lectura`, controlador inferior y layout posterior al escaneo.
- Mantener Producción, Preview y Scanner Test protegidas.
