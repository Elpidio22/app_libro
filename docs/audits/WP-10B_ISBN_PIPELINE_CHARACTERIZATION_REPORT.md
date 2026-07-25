# WP-10B — Caracterización del pipeline ISBN en Scanner Test

Fecha: 2026-07-25

## Identificación

- Paquete: WP-10B — Instrumentar y caracterizar el pipeline ISBN en Scanner Test.
- ID incluido: SCANNER-001.
- Rama: `investigation/wp-10b-isbn-pipeline-characterization`.
- Commit base: `7961a2ac3ff8982b67f2442fb41bb4285e1fd464`.
- Commit funcional: `dc45e41ff355a11e491c775a7e89c3213bd888c7`.
- Variante abierta: `com.elpidioluna.mibiblioteca.scannertest`.
- Variantes protegidas no abiertas ni modificadas: Producción, Dev y Preview.

## Archivos modificados

- `src/app/scanner.js`
- `src/services/isbnService.js`
- `src/services/isbnDiagnostics.js`
- `__tests__/isbn-pipeline-diagnostics.test.js`

No se modificaron SQLite, migraciones, backups, sesiones, estadísticas, portadas, navegación general, configuración nativa, packages Android, schemes ni dependencias.

## Evidencia física previa

Caso reportado antes de instrumentar:

- Libro físico: `Cómo ser un estoico`.
- ISBN-13 impreso informado: `9789878318424`.
- ISBN incorrecto observado por Scanner Test: `9788479532536`.
- Metadatos observados: `Los cuatro acuerdos`.
- Repeticiones previas: al menos 3.
- Libros guardados: 0.

## Diagnóstico previo del pipeline

- Callback identificado: `detectarISBN`.
- Conexión con Expo Camera: `onBarcodeScanned={paused ? undefined : detectarISBN}`.
- Forma del evento recibido: `{ type, data }`.
- El valor `data` se normaliza con `normalizarISBN(data)`.
- La normalización elimina prefijo `ISBN`, espacios y guiones; no inventa dígitos.
- El checksum se valida mediante `obtenerVariantesISBN`, que usa `validarISBN10` y `validarISBN13`.
- El ISBN enviado al servicio bibliográfico es el ISBN normalizado.
- Los proveedores consultados por el servicio son Google Books, Open Library y Mercado Libre como fallback.
- El formulario recibe `camposPersistibles(resultado)`, cuyo `isbn` proviene de `resultado.isbn`.
- La UI muestra el ISBN detectado o el ISBN del formulario.
- La variante runtime segura es `Constants.expoConfig?.extra?.appVariant`.

## Instrumentación agregada

La instrumentación queda activa únicamente si:

```text
extra.appVariant === "scannertest"
```

Se agregaron:

- Trazas estructuradas en consola con prefijo `[ISBN_PIPELINE_DIAGNOSTIC]`.
- Trazas de cámara con prefijo `[ISBN_CAMERA_DIAGNOSTIC]`.
- Panel de diagnóstico de solo lectura en Scanner Test.
- Utilidad pura `src/services/isbnDiagnostics.js`.
- Pruebas unitarias del pipeline diagnóstico.

La instrumentación registra:

- intento;
- timestamp;
- barcode type;
- raw camera data;
- ISBN normalizado;
- checksum;
- ISBN enviado al servicio;
- proveedor consultado;
- ISBN devuelto por proveedor;
- título devuelto;
- ISBN colocado en formulario;
- ISBN mostrado;
- error por etapa.

No registra datos personales, biblioteca, sesiones, rutas privadas, tokens ni respuestas completas de proveedores.

## Aislamiento Scanner Test

Confirmado por pruebas:

- Scanner Test activa la instrumentación.
- Producción no la activa.
- Development no la activa.
- Preview no la activa.

En Producción, Dev y Preview no se agrega panel ni logging nuevo condicionado por la variante.

## Prueba física instrumentada

Condición general:

- Dispositivo: INFINIX Infinix X6850, Android 15, API 35.
- Variante: `Mi Biblioteca Scanner Test`.
- Package: `com.elpidioluna.mibiblioteca.scannertest`.
- Cámara montada correctamente: `camera_ready`.
- Permiso de cámara: concedido.
- Libro físico: `Cómo ser un estoico`.
- ISBN impreso informado: `9789878318424`.
- Libros guardados: 0.

| Intento físico | Condición física | Primeras lecturas inválidas | Barcode válido | Raw camera data válido | Normalizado | Checksum | ISBN enviado al servicio | Proveedor aceptado | ISBN/título devuelto | ISBN formulario/UI | Resultado |
|---|---|---:|---|---|---|---|---|---|---|---|---|
| 1 | Perpendicular, buena luz, un solo código visible según prueba | No registrada en ventana final | `ean13` | `9788879532136` | `9788879532136` | válido | `9788879532136` | Open Library | `9788879532136` / `L'inquisitore` | `9788879532136` | discrepancia nace en cámara |
| 2 | Ligera variación de distancia | `upc_a` raw `710824253253`, inválido, sin bloqueo | `ean13` | `9788879532136` | `9788879532136` | válido | `9788879532136` | Open Library | `9788879532136` / `L'inquisitore` | `9788879532136` | discrepancia nace en cámara |
| 3 | Cubriendo código secundario visible | `ean13` raw `4782803253253`, checksum inválido, sin bloqueo | `ean13` | `9788479532536` | `9788479532536` | válido | `9788479532536` | Open Library | `9788479532536` / `Los Cuatro Acuerdos` | `9788479532536` | discrepancia nace en cámara |

## Primera capa de discrepancia

Resultado: Capa 1 — Cámara.

La discrepancia aparece en `rawCameraData`, antes de:

- normalización;
- checksum;
- conversión ISBN-10/ISBN-13;
- consulta a proveedores;
- fusión de resultados;
- estado del formulario;
- interfaz.

Los proveedores no inventan el ISBN incorrecto: consultan y devuelven datos para el ISBN que la cámara ya entregó como crudo.

## Causa confirmada o limitación

Causa confirmada hasta el alcance de WP-10B:

- Expo Camera / decodificador nativo entrega repetidamente un EAN-13 matemáticamente válido distinto del ISBN impreso informado.

Limitación:

- WP-10B no fotografía ni compara visualmente el código impreso.
- WP-10B no implementa corrección, consenso, confirmación visual ni OCR.
- SCANNER-001 permanece abierto.

## Pruebas automáticas

Baseline antes de modificar:

```text
npm test -- --runInBand __tests__/isbn-service.test.js __tests__/scanner-double-save.test.js __tests__/app-config.test.js
```

Resultado:

- 3 suites aprobadas.
- 31 tests aprobados.

Pruebas dirigidas después de instrumentar:

```text
npm test -- --runInBand __tests__/app-config.test.js __tests__/isbn-service.test.js __tests__/isbn-pipeline-diagnostics.test.js __tests__/scanner-double-save.test.js
```

Resultado:

- 4 suites aprobadas.
- 37 tests aprobados.

Prueba dirigida adicional tras corregir el warning visual del panel:

```text
npm test -- --runInBand __tests__/isbn-pipeline-diagnostics.test.js __tests__/scanner-double-save.test.js
```

Resultado:

- 2 suites aprobadas.
- 14 tests aprobados.

Suite completa:

```text
npm test -- --runInBand
```

Resultado:

- 14 suites aprobadas.
- 240 tests aprobados.

Lint:

```text
npm run lint
```

Resultado: aprobado.

`git diff --check`: aprobado.

## Versiones de datos

- `DATABASE_VERSION = 8`.
- `BACKUP_VERSION = 7`.
- No se creó migración 9.
- No se modificó SQLite.
- No se modificó backup.

## Estado de datos y variantes

- Libros guardados: 0.
- Producción abierta: no.
- Dev abierta: no.
- Preview abierta: no.
- Scanner Test abierta: sí.
- Datos de Producción, Dev y Preview no limpiados.
- No se ejecutó `pm clear`.
- No se desinstaló ninguna variante.
- No se instaló otro APK.
- No se ejecutó prebuild ni Gradle.

## Stashes

Stashes intactos:

- `stash@{0}: On main: wip: bloque generado por Expo CLI en main`
- `stash@{1}: On fix/isbn-rate-limits: wip: experimento scanner ISBN pendiente`

## Estado de SCANNER-001

- Estado: abierto.
- Reproducido: sí.
- Caracterizado: sí.
- Primera capa localizada: cámara / decodificador nativo.
- Resuelto: no.

## Próximo paquete propuesto

WP-10C debería implementar una mitigación sin confiar en una única lectura válida:

- consenso de múltiples lecturas idénticas;
- mostrar confirmación visual del ISBN antes de consultar;
- descartar cambios bruscos entre lecturas consecutivas;
- permitir ingreso manual conservando el ISBN impreso;
- evaluar captura/foto u OCR solo como paquete separado si el consenso no alcanza.

No se recomienda cambiar proveedores bibliográficos para resolver SCANNER-001, porque la discrepancia ya existe en el valor crudo de cámara.
