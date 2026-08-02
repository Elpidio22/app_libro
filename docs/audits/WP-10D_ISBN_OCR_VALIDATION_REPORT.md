# WP-10D - Validación visual asistida de ISBN impreso con OCR local

Fecha: 2026-08-02

## Identificación

- Paquete maestro: INT-DEV-001 - Consolidación de Dev, recuperación segura de su base y validación OCR del ISBN.
- Fase: B.
- ID incluido: SCANNER-001.
- Rama integrada: `integration/dev-next`.
- SHA base: `7d9dbb726e7477b6c8ebc5a56d51f0e593a5986c`.
- Commit JS/UI: `2cae2bc feat: validar ISBN impreso con OCR local`.
- Commit nativo complementario: `b03b6d3 fix: incluir implementacion Android del OCR local`.

## Problema abordado

WP-10C mitigó la consulta automática, pero el decodificador nativo de cámara aún podía devolver un ISBN matemáticamente válido que no correspondía al número impreso del libro.

El caso físico conocido es:

- libro: `Cómo ser un estoico`;
- ISBN impreso esperado: `9789878318424`;
- ISBN incorrecto observado por cámara: `9788879532136`.

El OCR se agregó como segunda fuente local para comparar el ISBN impreso contra el ISBN devuelto por el barcode scanner antes de consultar catálogos.

## Tecnología OCR

Se creó un módulo Expo local:

- `modules/expo-isbn-ocr`.

Android:

- Expo Modules API;
- módulo nativo: `expo.modules.isbnocr.ExpoIsbnOcrModule`;
- dependencia ML Kit: `com.google.mlkit:text-recognition:16.0.1`;
- modelo latino embebido en la APK;
- sin OCR remoto;
- sin envío de imágenes a servidores.

Autolinking:

```text
npx expo-modules-autolinking search --platform android --json
```

Resultado:

- `expo-isbn-ocr` detectado con módulo Android `expo.modules.isbnocr.ExpoIsbnOcrModule`.

## Flujo implementado

El flujo queda así:

1. La cámara acepta `ean13`.
2. El estabilizador conserva la mitigación WP-10C.
3. Solo tras tres lecturas iguales se obtiene un candidato estable.
4. Se captura una imagen temporal con `CameraView.takePictureAsync`.
5. El módulo OCR local lee texto de la imagen.
6. JavaScript extrae ISBN candidatos, normaliza, valida checksum y compara variantes ISBN-10/ISBN-13.
7. La imagen temporal se elimina al terminar, tanto en éxito como en error.
8. La búsqueda de proveedores no se ejecuta automáticamente.
9. El usuario debe confirmar explícitamente qué ISBN usar.

## Estados OCR

- `MATCH`: barcode y OCR coinciden.
- `DISCREPANCY`: OCR detecta un ISBN válido distinto.
- `UNCERTAIN`: OCR no detecta un ISBN válido.
- `AMBIGUOUS`: OCR detecta varios ISBN válidos distintos.
- `ERROR`: falla captura, módulo nativo u OCR.
- `CANCELED`: operación cancelada.

## Comportamiento de UI

`MATCH`:

- muestra `ISBN verificado`;
- permite `BUSCAR ESTE ISBN`;
- no consulta automáticamente.

`DISCREPANCY`:

- informa el ISBN escaneado y el ISBN impreso detectado;
- no consulta automáticamente;
- permite buscar explícitamente el ISBN impreso;
- permite corregir manualmente.

`UNCERTAIN` / `ERROR`:

- informa que el OCR no pudo confirmar el ISBN;
- permite buscar el ISBN escaneado solo si el usuario lo revisó visualmente;
- permite carga manual.

`AMBIGUOUS`:

- informa los ISBN candidatos;
- fuerza reintento o corrección manual.

## Archivos modificados

- `src/app/scanner.js`
- `src/services/isbnOcrService.js`
- `src/services/nativeOcrModule.js`
- `modules/expo-isbn-ocr/expo-module.config.json`
- `modules/expo-isbn-ocr/index.js`
- `modules/expo-isbn-ocr/package.json`
- `modules/expo-isbn-ocr/android/build.gradle`
- `modules/expo-isbn-ocr/android/src/main/AndroidManifest.xml`
- `modules/expo-isbn-ocr/android/src/main/java/expo/modules/isbnocr/ExpoIsbnOcrModule.kt`
- `__tests__/isbn-ocr-service.test.js`
- `__tests__/isbn-ocr-module.test.js`
- `__tests__/scanner-ocr-validation.test.js`

No se modificaron SQLite, migraciones, backups, sesiones, crónicas, portadas persistentes ni proveedores bibliográficos.

## Pruebas ejecutadas

Pruebas dirigidas:

```text
npx jest __tests__/isbn-ocr-service.test.js __tests__/isbn-ocr-module.test.js __tests__/scanner-ocr-validation.test.js __tests__/scanner-isbn-mitigation.test.js __tests__/isbn-service.test.js __tests__/isbn-scan-stabilizer.test.js --runInBand
```

Resultado:

- 6 suites aprobadas.
- 52 tests aprobados.

Suite completa posterior:

```text
npm test -- --runInBand
```

Resultado posterior a la integración:

- 19 suites aprobadas.
- 310 tests aprobados.

Lint:

```text
npx expo lint
```

Resultado: aprobado.

Typecheck:

```text
npx tsc --noEmit
```

Resultado: aprobado con el alcance normal del proyecto sobre TypeScript y definiciones; la lógica principal de la app sigue en JavaScript.

`git diff --check`: aprobado.

## Estado de SCANNER-001

OCR implementado y probado automáticamente.

No se declara resuelto físicamente todavía.

Pendiente:

- instalar la APK Dev integrada;
- probar físicamente `Cómo ser un estoico` con ISBN impreso `9789878318424`;
- probar al menos tres libros físicos adicionales;
- validar coincidencia, discrepancia, reescaneo, entrada manual y ausencia de búsqueda automática.

