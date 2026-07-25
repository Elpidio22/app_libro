# WP-10C - Mitigacion de lecturas ISBN incorrectas

Fecha: 2026-07-25

## Identificacion

- Paquete: WP-10C - Mitigar SCANNER-001 sin cambiar camara nativa.
- ID incluido: SCANNER-001.
- Rama: `fix/wp-10c-isbn-scan-mitigation`.
- Commit base: `7d4acfd7ea132824e5127530afeec6186cf3ebb2`.
- Commit funcional: `a2b1e0d2330f3afa64cb0f6cdece5d95db689004`.
- Variante abierta para prueba fisica: `com.elpidioluna.mibiblioteca.scannertest`.
- Variantes protegidas no abiertas ni modificadas durante la prueba de WP-10C: Produccion, Dev y Preview.

## Diagnostico previo

WP-10B confirmo que la discrepancia nace antes del servicio bibliografico:

- Libro fisico: `Como ser un estoico`.
- ISBN impreso informado: `9789878318424`.
- ISBN incorrectos observados desde el decoder nativo: `9788879532136` y `9788479532536`.
- Ambos ISBN incorrectos son matematicamente validos, por lo que el checksum no alcanza para detectar el error.
- El problema aparece en `rawCameraData`, antes de normalizacion, proveedores, fusion de resultados y formulario.

## Archivos modificados

- `src/app/scanner.js`
- `src/services/isbnDiagnostics.js`
- `src/services/isbnScanStabilizer.js`
- `__tests__/isbn-scan-stabilizer.test.js`
- `__tests__/scanner-isbn-mitigation.test.js`

No se modificaron SQLite, migraciones, backups, sesiones, estadisticas, portadas, navegacion general, configuracion nativa, packages Android, schemes ni dependencias.

## Flujo implementado

Estados del nuevo flujo:

- `scanning`: sin muestras ISBN validas recientes.
- `collecting`: existe al menos una muestra ISBN valida, pero todavia no hay candidato estable.
- `unstable`: se detectaron dos o mas ISBN validos distintos dentro de la ventana temporal.
- `candidate`: se detecto un candidato estable, pero aun no esta confirmado por el usuario.

Parametros:

- Ventana temporal: `1200 ms`.
- Muestras minimas iguales para candidato: `3`.

Reglas:

- Una lectura valida ya no consulta proveedores automaticamente.
- Tres lecturas iguales dentro de la ventana muestran un candidato visual.
- Candidatos contradictorios pausan el escaner y fuerzan reintento o ingreso manual.
- UPC/EAN no ISBN y checksums invalidos no bloquean el escaner.
- El candidato se muestra grande y separado antes de consultar.
- La consulta bibliografica solo ocurre al pulsar `BUSCAR ESTE ISBN`.
- El ISBN confirmado se conserva como fuente de verdad para el formulario.
- Si el candidato no coincide con el numero impreso, el flujo indica no buscar y ofrece `CORREGIR MANUALMENTE`.
- La correccion manual abre el ISBN vacio para no arrastrar un candidato falso.

## Proveedores

No se modifico la seleccion de proveedores bibliograficos.

El servicio existente sigue exigiendo coincidencia exacta de ISBN equivalente antes de aceptar datos:

- Google Books.
- Open Library.
- Mercado Libre como fallback verificable.

WP-10C solo cambia el momento de consulta: los proveedores ya no reciben el ISBN de camara hasta que el usuario lo confirma.

## Compatibilidad

- WP-09 preservado: el lock de guardado `saveLockRef` no fue reemplazado ni debilitado.
- El nuevo lock `searchLockRef` protege la consulta confirmada contra doble pulsacion.
- La instrumentacion de Scanner Test permanece limitada a `extra.appVariant === "scannertest"`.
- `DATABASE_VERSION = 8`.
- `BACKUP_VERSION = 7`.

## Pruebas automaticas

Baseline antes de modificar:

```text
npm test -- --runInBand __tests__/app-config.test.js __tests__/isbn-service.test.js __tests__/isbn-pipeline-diagnostics.test.js __tests__/scanner-double-save.test.js
```

Resultado:

- 4 suites aprobadas.
- 37 tests aprobados.

Pruebas dirigidas despues de implementar:

```text
npm test -- --runInBand __tests__/app-config.test.js __tests__/isbn-service.test.js __tests__/isbn-pipeline-diagnostics.test.js __tests__/scanner-double-save.test.js __tests__/isbn-scan-stabilizer.test.js __tests__/scanner-isbn-mitigation.test.js
```

Resultado:

- 6 suites aprobadas.
- 46 tests aprobados.

Prueba dirigida adicional tras endurecer el boton manual:

```text
npm test -- --runInBand __tests__/scanner-isbn-mitigation.test.js __tests__/isbn-scan-stabilizer.test.js __tests__/isbn-service.test.js __tests__/isbn-pipeline-diagnostics.test.js __tests__/scanner-double-save.test.js
```

Resultado:

- 5 suites aprobadas.
- 39 tests aprobados.

Suite completa:

```text
npm test -- --runInBand
```

Resultado:

- 16 suites aprobadas.
- 249 tests aprobados.

Lint:

```text
npx expo lint
```

Resultado: aprobado.

`git diff --check`: aprobado.

## Prueba fisica en Scanner Test

Condicion general:

- Dispositivo: INFINIX Infinix X6850, Android 15, API 35.
- Variante: `Mi Biblioteca Scanner Test`.
- Package: `com.elpidioluna.mibiblioteca.scannertest`.
- Camara montada correctamente: `camera_ready`.
- Permiso de camara: concedido.
- Libro fisico: `Como ser un estoico`.
- ISBN impreso informado: `9789878318424`.
- Libros guardados: 0.

| Intento | Condicion | Raw/candidato mostrado | Estado | Consultas antes de confirmar | Resultado |
|---|---|---|---|---:|---|
| 1 | Escaneo fisico con el libro sobre fondo oscuro | `9788479532536` | `candidate`, 3 muestras | 0 | La app pauso el escaner y mostro confirmacion visual antes de buscar |
| 2 | Correccion manual desde candidato falso | campo ISBN vacio | `manual` | 0 | No se arrastro el candidato falso al formulario |
| 3 | Ingreso manual de `9789878318424` | `9789878318424` | consulta manual | 1 despues de accion explicita | Catalogos respondieron `rate_limited`; datos escritos conservados |

Evidencia visual observada:

- Candidato mostrado: `9788479532536`.
- Mensaje: "Comparalo con el numero impreso en el libro. Si no coincide, no busques: ingresalo manualmente."
- Botones disponibles: `BUSCAR ESTE ISBN`, `VOLVER A ESCANEAR`, `CORREGIR MANUALMENTE`.
- Panel Scanner Test: `Escaneo: candidate muestras=3 candidato=9788479532536 confirmado=sin confirmar`.
- Panel Scanner Test: `Servicio: sin consulta`.

## Resultado de SCANNER-001

- Estado anterior: abierto, reproducido y caracterizado.
- Estado WP-10C: mitigado, no cerrado definitivamente.
- Motivo: la app ya no acepta automaticamente el ISBN falso ni consulta proveedores sin confirmacion.
- Riesgo residual: si el usuario confirma manualmente un candidato visualmente incorrecto, la app consultara ese ISBN porque no existe comparacion optica del texto impreso.
- Solucion definitiva propuesta para otro paquete: captura/foto del codigo impreso con OCR o crop asistido para comparar el texto visual contra el decoder nativo.

## Estado de datos y variantes

- Libros guardados durante WP-10C: 0.
- Produccion abierta o modificada: no.
- Dev abierta o modificada: no.
- Preview abierta o modificada: no.
- Scanner Test abierta: si.
- No se ejecuto `pm clear`.
- No se desinstalo ninguna variante.
- No se reinstalo APK.
- No se ejecuto prebuild, Gradle, EAS ni build nativo.
- No se modificaron stashes.

## Stashes

Stashes intactos:

- `stash@{0}: On main: wip: bloque generado por Expo CLI en main`
- `stash@{1}: On fix/isbn-rate-limits: wip: experimento scanner ISBN pendiente`

## Proximo paquete recomendado

WP-10D deberia abordar validacion visual asistida si se quiere cerrar SCANNER-001 de forma definitiva:

- tomar una foto/crop del codigo de barras;
- intentar OCR del numero impreso;
- comparar OCR contra `rawCameraData`;
- bloquear la consulta si no coinciden;
- mantener manual como fallback sin alterar SQLite.
