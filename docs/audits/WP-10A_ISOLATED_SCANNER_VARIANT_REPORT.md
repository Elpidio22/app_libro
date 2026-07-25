# WP-10A — Preparar variante Android aislada para pruebas físicas del escáner

Fecha: 2026-07-25  
Rama: `chore/wp-10a-isolated-scanner-variant`

## Resultado general

WP-10A completado.

Se agregó una cuarta variante Android aislada para preparar la repetición de la caracterización física del escáner ISBN.

SCANNER-001 permanece abierto. Este paquete no corrige ni cierra el problema; solo deja un entorno aislado listo para WP-10B.

## Commits

- Commit base: `6b77cab6ca75c07ecb2d71aaa07bf5624e72359d`
- Commit funcional: `480e6a1e3db7b536cbedae661be46904b47eb167`
- Commit documental: este commit (`docs: registrar variante aislada Scanner Test`).

## Archivos modificados

- `app.config.js`
- `package.json`
- `eas.json`
- `__tests__/app-config.test.js`
- `docs/audits/WP-10A_ISOLATED_SCANNER_VARIANT_REPORT.md`

## Arquitectura previa de variantes

La selección de variantes estaba centralizada en `app.config.js` mediante:

`process.env.APP_VARIANT || 'production'`

Variantes previas:

- `production`
- `development`
- `preview`

Cada variante resolvía:

- `name`
- `scheme`
- `android.package`
- `extra.appVariant`

La carpeta `android/` existe como salida nativa generada e ignorada por Git.

## Configuración agregada

Se agregó la variante:

- Valor interno: `scannertest`
- Nombre visible: `Mi Biblioteca Scanner Test`
- Package Android: `com.elpidioluna.mibiblioteca.scannertest`
- Scheme: `mi-biblioteca-scannertest`

No se modificaron los packages, nombres ni schemes de Producción, Dev o Preview.

## Scripts agregados

En `package.json`:

- `start:scannertest`
- `android:scannertest`

Ambos scripts fijan explícitamente `APP_VARIANT='scannertest'` mediante PowerShell, sin agregar dependencias.

Durante `expo prebuild`, Expo intentó cambiar los scripts existentes `android` e `ios` a `expo run:*`. Ese cambio fue revertido manualmente para preservar el comportamiento previo:

- `android`: `expo start --android`
- `ios`: `expo start --ios`

## Perfil EAS agregado

En `eas.json`:

- Perfil: `scannertest`
- `developmentClient: true`
- `distribution: internal`
- `env.APP_VARIANT: scannertest`
- `android.buildType: apk`

No se modificaron los perfiles existentes de Producción, Development ni Preview.

## Configuración resuelta de Expo

Verificada con `npx expo config --type public --json`.

Producción:

- `name`: `Mi Biblioteca`
- `slug`: `mi-biblioteca`
- `scheme`: `applibro`
- `android.package`: `com.elpidioluna.mibiblioteca`
- `extra.appVariant`: `production`

Development:

- `name`: `Mi Biblioteca Dev`
- `slug`: `mi-biblioteca`
- `scheme`: `mibiblioteca-dev`
- `android.package`: `com.elpidioluna.mibiblioteca.dev`
- `extra.appVariant`: `development`

Preview:

- `name`: `Mi Biblioteca Prueba`
- `slug`: `mi-biblioteca`
- `scheme`: `mi-biblioteca-preview`
- `android.package`: `com.elpidioluna.mibiblioteca.preview`
- `extra.appVariant`: `preview`

Scanner Test:

- `name`: `Mi Biblioteca Scanner Test`
- `slug`: `mi-biblioteca`
- `scheme`: `mi-biblioteca-scannertest`
- `android.package`: `com.elpidioluna.mibiblioteca.scannertest`
- `extra.appVariant`: `scannertest`

Los cuatro packages y los cuatro schemes son distintos.

## Pruebas

Baseline antes de modificar:

- `npm test -- --runInBand __tests__/isbn-service.test.js __tests__/scanner-double-save.test.js`
- Resultado: 2 suites aprobadas, 24 tests aprobados.

Pruebas dirigidas después de configurar:

- `npm test -- --runInBand __tests__/app-config.test.js __tests__/isbn-service.test.js __tests__/scanner-double-save.test.js`
- Resultado: 3 suites aprobadas, 31 tests aprobados.

Pruebas dirigidas ampliadas:

- `npm test -- --runInBand __tests__/app-config.test.js __tests__/isbn-service.test.js __tests__/scanner-double-save.test.js __tests__/database.test.js`
- Resultado: 4 suites aprobadas, 61 tests aprobados.

Suite completa:

- `npm test -- --runInBand`
- Resultado: 13 suites aprobadas, 234 tests aprobados.

Lint:

- `npm run lint`
- Resultado: aprobado.

Diff check:

- `git diff --check`
- Resultado: aprobado.

## Versiones de datos

- `DATABASE_VERSION = 8`
- `BACKUP_VERSION = 7`

No se creó migración 9.

No se modificó SQLite, backup, sesiones, estadísticas, scanner ni proveedores ISBN.

## Método de build

Se utilizó build local Android, únicamente para Scanner Test.

Pasos:

1. `APP_VARIANT=scannertest`
2. `npx expo prebuild --platform android --no-install`
3. `.\gradlew.bat :app:assembleDebug` desde `android/`

No se usó:

- `npm install`
- EAS
- Gradle de Producción
- build de Dev
- build de Preview
- AAB
- Play Store
- credenciales de publicación
- `expo prebuild --clean`

## Artefacto

APK temporal generado:

- `E:\Proyectos\app_libro\android\app\build\outputs\apk\debug\app-debug.apk`

El APK no fue versionado.

La carpeta `android/` permanece ignorada por Git.

## Verificación previa del application ID

Antes de instalar, se inspeccionó el APK con herramientas del Android SDK.

`aapt dump badging` confirmó:

- package: `com.elpidioluna.mibiblioteca.scannertest`
- versionCode: `1`
- versionName: `1.0.0`
- application-label: `Mi Biblioteca Scanner Test`

`apkanalyzer manifest application-id` confirmó:

- `com.elpidioluna.mibiblioteca.scannertest`

No se confió únicamente en el nombre del archivo.

## Instalación

Antes de instalar se verificó que `com.elpidioluna.mibiblioteca.scannertest` no existía.

Instalación:

- `adb install E:\Proyectos\app_libro\android\app\build\outputs\apk\debug\app-debug.apk`
- Resultado: `Success`

No se actualizó Producción, Dev ni Preview.

## Dispositivo

- Fabricante: INFINIX
- Modelo: Infinix X6850
- Android: 15
- API: 35

Se detectó exactamente un dispositivo autorizado en estado `device`.

## Package Scanner Test instalado

`dumpsys package com.elpidioluna.mibiblioteca.scannertest` confirmó:

- package: `com.elpidioluna.mibiblioteca.scannertest`
- versionName: `1.0.0`
- versionCode: `1`
- uid: `10373`
- dataDir: `/data/user/0/com.elpidioluna.mibiblioteca.scannertest`
- firstInstallTime: `2026-07-25 00:47:48`
- lastUpdateTime: `2026-07-25 00:47:48`
- cámara concedida luego de permiso UI: `granted=true`

## Aislamiento Android

Metadatos observados:

- Producción dataDir: `/data/user/0/com.elpidioluna.mibiblioteca`
- Dev dataDir: `/data/user/0/com.elpidioluna.mibiblioteca.dev`
- Preview dataDir: `/data/user/0/com.elpidioluna.mibiblioteca.preview`
- Scanner Test dataDir: `/data/user/0/com.elpidioluna.mibiblioteca.scannertest`

UIDs observados:

- Producción: `10359`
- Dev: `10356`
- Preview: `10369`
- Scanner Test: `10373`

No se inspeccionaron archivos internos ni bases privadas de las variantes.

## Variantes protegidas antes y después

Producción:

- Package: `com.elpidioluna.mibiblioteca`
- versionName: `1.0.0`
- versionCode: `1`
- lastUpdateTime antes/después: `2026-07-13 02:36:58`
- No abierta ni modificada.

Dev:

- Package: `com.elpidioluna.mibiblioteca.dev`
- versionName: `1.0.0`
- versionCode: `1`
- lastUpdateTime antes/después: `2026-07-15 03:08:14`
- No limpiada, reparada, actualizada ni modificada.

Preview:

- Package: `com.elpidioluna.mibiblioteca.preview`
- versionName: `1.0.0`
- versionCode: `1`
- lastUpdateTime antes/después: `2026-07-18 00:03:43`
- No abierta ni modificada.

## Metro y código actual

Metro se inició desde:

- `E:\Proyectos\app_libro`

Comando:

- `npm run start:scannertest -- --host lan`

Salida relevante:

- `APP_VARIANT='scannertest'`
- `Using src/app as the root directory for Expo Router.`
- `Waiting on http://localhost:8081`
- `Android Bundled 968ms node_modules\expo-router\entry.js (1311 modules)`

Scanner Test fue abierto mediante package exacto:

- `com.elpidioluna.mibiblioteca.scannertest`

Actividad enfocada:

- `com.elpidioluna.mibiblioteca.scannertest/.MainActivity`

## Inicialización SQLite

Scanner Test inició sin el error SQLite observado en Dev durante WP-10.

La biblioteca mostró:

- `0 LIBROS`
- mensaje de biblioteca vacía.

Al ser package nuevo, el almacenamiento Android comenzó vacío e independiente. La app pudo iniciar y usar el esquema vigente sin importar backups ni copiar bases.

Migración esperada:

- base nueva `0 → 8`

Evidencia práctica:

- app abrió correctamente;
- no apareció error de identificadores inválidos;
- biblioteca vacía;
- acceso a Añadir;
- acceso a Escanear;
- cámara visible.

No se extrajo la base privada ni se inspeccionaron archivos internos.

## Acceso a Añadir → Escanear

Se navegó únicamente dentro de Scanner Test:

- Biblioteca inicial vacía.
- Añadir.
- Escanear.

Resultado:

- pantalla accesible;
- permiso de cámara solicitado para `Mi Biblioteca Scanner Test`;
- permiso concedido mediante UI del sistema para Scanner Test;
- vista previa de cámara visible;
- sin fallo SQLite;
- sin datos heredados.

## Lecturas físicas y datos

- ISBN físicos leídos: 0.
- Libros guardados: 0.
- Backups importados: 0.
- Proveedores consultados: 0.
- Bases copiadas: 0.
- Portadas copiadas: 0.

WP-10A no ejecutó caracterización física; solo preparó el entorno.

## Artefactos excluidos

No se incorporaron al repositorio:

- APK;
- AAB;
- bases;
- backups;
- portadas;
- capturas;
- videos;
- logs completos;
- archivos generados de Gradle;
- credenciales;
- datos personales.

Las capturas temporales se usaron fuera del repositorio solo para verificar UI y no fueron versionadas.

## Compatibilidad funcional

No se modificó:

- `src/app/scanner.js`;
- servicios ISBN;
- validación checksum;
- proveedores;
- SQLite;
- migraciones;
- backup/importación;
- sesiones;
- estadísticas;
- navegación funcional;
- WP-08;
- WP-09.

## Estado Git

Después del commit funcional, el árbol tracked quedó limpio.

Después del build, solo apareció `android/` como carpeta ignorada.

Antes del commit documental, el único archivo tracked nuevo fue este reporte.

## Stashes

Stashes preservados intactos:

- `stash@{0}: On main: wip: bloque generado por Expo CLI en main`
- `stash@{1}: On fix/isbn-rate-limits: wip: experimento scanner ISBN pendiente`

## Riesgos pendientes

- SCANNER-001 sigue abierto.
- Scanner Test queda como variante técnica local y descartable.
- La caracterización física real todavía debe ejecutarse en WP-10B.
- La carpeta `android/` ignorada quedó regenerada para Scanner Test en el entorno local; no fue versionada.

## Próximo paquete recomendado

`WP-10B — Repetir caracterización física del escáner en Scanner Test`

Objetivo esperado:

- usar `com.elpidioluna.mibiblioteca.scannertest`;
- pedir al usuario ISBN físicos;
- realizar matriz física;
- no guardar libros;
- no tocar Producción, Dev ni Preview.

## Estado de SCANNER-001

SCANNER-001 permanece abierto.

WP-10A prepara el entorno, pero no reproduce, descarta ni corrige el problema.
