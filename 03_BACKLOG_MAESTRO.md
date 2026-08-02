# Backlog maestro

## ENV-DEV-001 — Base sintética Dev bloqueada por UUID inválidos de sesiones

Estado: implementado y probado automáticamente; pendiente de comprobar arranque real de Dev.

Evidencia:

- Rama integrada: `integration/dev-next`.
- Commit funcional: `60ab20a fix: recuperar UUID sintéticos inválidos solo en Dev`.
- La recuperación se limita a `extra.appVariant === "development"`.
- Solo modifica `sesiones_lectura.uuid` cuando el valor es nulo, vacío o duplicado.
- No modifica libros, progreso, fechas, estadísticas, portadas, etiquetas, notas ni tiempos de lectura.
- Producción, Preview y Scanner Test conservan el bloqueo seguro ante bases incompatibles.
- Pruebas dirigidas: `database.test.js` y `reading-sessions.test.js` aprobadas.
- Suite integrada posterior: 19 suites y 310 tests aprobados.

## SCANNER-001 — El decoder de cámara podía devolver un ISBN válido pero incorrecto

Estado: OCR implementado; pendiente de validación física.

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

- Probar `Cómo ser un estoico` con ISBN impreso `9789878318424`.
- Probar al menos tres libros físicos adicionales.
- Validar coincidencia, discrepancia, reescaneo, entrada manual y ausencia de consulta automática.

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

Estado: implementado en WP-12; pendiente de validación física.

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

## UI-005 — La barra fija inferior dominaba y podía tapar contenido

Estado: implementado en WP-12 y consolidado en WP-12H; pendiente de validación física.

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
- Falta validación física en Dev para confirmar contenido largo, teclado real, fontScale y sensación táctil.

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

WP-12A — Build e instalación controlada exclusivamente en Dev para validación funcional y visual en dispositivo.

Condiciones:

- Dev es la única variante autorizada.
- Preview, Producción y Scanner Test no están autorizadas.
- Verificar package `com.elpidioluna.mibiblioteca.dev` antes de instalar.
- No reutilizar el `android/` de Scanner Test sin regeneración o aislamiento explícito.
- No instalar nada sin checkpoint humano previo.
