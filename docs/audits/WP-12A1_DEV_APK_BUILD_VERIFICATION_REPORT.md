# WP-12A1 — Generación y verificación aislada de APK Dev

Fecha: 2026-08-01

## 1. Estado

Completado.

Clasificación: `APTO PARA WP-12A2`.

No se instaló el APK. No se abrió ninguna variante. No se accedió a SQLite, preferencias, portadas ni datos privados.

## 2. Rama base y SHA fuente

- Rama base: `audit/wp-12i-post-consolidation-gate`
- SHA fuente: `148e165c0080a454c68914d9f25c6be452830aa8`
- Rama de build: `build/wp-12a1-dev-artifact`

El SHA fuente contiene WP-12H y WP-12I, con FEATURE-002, UI-001, WP-11 y WP-12 en su genealogía.

## 3. Método de aislamiento

Se creó un worktree temporal fuera del repositorio principal:

```text
E:\Temp\wp-12a1-dev-build\source
```

Comando utilizado:

```bash
git worktree add --detach "E:\Temp\wp-12a1-dev-build\source" 148e165c0080a454c68914d9f25c6be452830aa8
```

El worktree temporal quedó en el SHA exacto y limpio antes de instalar dependencias.

## 4. Configuración real de variantes

La variante se selecciona mediante:

```text
APP_VARIANT
```

Valor usado para Dev:

```text
development
```

Configuración resuelta:

| Variante | Nombre visible | Scheme | Package | versionName | versionCode |
|---|---|---|---|---|---|
| production | Mi Biblioteca | applibro | `com.elpidioluna.mibiblioteca` | 1.0.0 | base |
| development | Mi Biblioteca Dev | mibiblioteca-dev | `com.elpidioluna.mibiblioteca.dev` | 1.0.0 | base |
| preview | Mi Biblioteca Prueba | mi-biblioteca-preview | `com.elpidioluna.mibiblioteca.preview` | 1.0.0 | 3 |
| scannertest | Mi Biblioteca Scanner Test | mi-biblioteca-scannertest | `com.elpidioluna.mibiblioteca.scannertest` | 1.0.0 | base |

Perfil relacionado en `eas.json`:

- `development`
- `developmentClient: true`
- `distribution: internal`
- `APP_VARIANT: development`

## 5. Configuración Expo resuelta

Comando:

```bash
APP_VARIANT=development npx expo config --type public --json
```

Resultado relevante:

- name: `Mi Biblioteca Dev`
- slug: `mi-biblioteca`
- scheme: `mibiblioteca-dev`
- android.package: `com.elpidioluna.mibiblioteca.dev`
- version: `1.0.0`
- android.versionCode: no definido en config pública; Gradle generado usa `1`
- extra.appVariant: `development`

## 6. Riesgo Scanner Test y mitigación

WP-12I detectó que el directorio `android/` del repositorio principal apunta a:

```text
com.elpidioluna.mibiblioteca.scannertest
```

Mitigación aplicada:

- No se ejecutó build sobre el `android/` del repositorio principal.
- No se reutilizó ningún APK existente en `android/app/build/outputs`.
- Se generó nativo exclusivamente en el worktree temporal.
- Se verificó antes de Gradle que el nativo temporal contenía:
  - `namespace 'com.elpidioluna.mibiblioteca.dev'`
  - `applicationId 'com.elpidioluna.mibiblioteca.dev'`

## 7. Dependencias

Comando ejecutado en el worktree temporal:

```bash
npm ci
```

Resultado:

- dependencias instaladas desde lockfile;
- sin actualización de dependencias;
- sin modificar el repositorio principal.

Warnings:

- advertencias npm de peer dependency/deprecated packages;
- reporte de vulnerabilidades de `npm audit`;
- no se ejecutó `npm audit fix`.

## 8. Validaciones previas al build

### Suite completa

Comando:

```bash
npm test -- --runInBand
```

Resultado:

- 16 suites aprobadas.
- 277 tests aprobados.

### Lint

Comando:

```bash
npx expo lint
```

Resultado: aprobado.

### Typecheck

Comando:

```bash
npx tsc --noEmit
```

Resultado: aprobado.

Alcance: el `tsconfig.json` actual no valida completamente los archivos `.js`.

### Diff-check

Comando:

```bash
git diff --check
```

Resultado: aprobado en el worktree temporal antes del prebuild.

## 9. Generación nativa y build

Prebuild ejecutado solo en temporal:

```bash
APP_VARIANT=development NODE_ENV=production npx expo prebuild --platform android --no-install
```

Build ejecutado solo en temporal:

```bash
APP_VARIANT=development NODE_ENV=production .\gradlew.bat :app:assembleRelease --console=plain --info --stacktrace --no-daemon --max-workers=2
```

Variables de entorno relevantes:

- `JAVA_HOME=C:\Program Files\Android\Android Studio\jbr`
- `ANDROID_HOME=E:\AndroidDev\Sdk`
- `ANDROID_SDK_ROOT=E:\AndroidDev\Sdk`

Resultado Gradle: exitoso.

## 10. Artefacto final

Ruta:

```text
E:\Temp\wp-12a1-dev-build\artifacts\mi-biblioteca-dev-wp12a1-148e165.apk
```

Nombre:

```text
mi-biblioteca-dev-wp12a1-148e165.apk
```

Datos:

- Tamaño: `107223738` bytes.
- SHA-256: `667A978372C3114DE54B5A890CFEEFD02AD1AA9FA466EEFD9048C7AF70473A5B`.
- Tipo: APK.
- Bundle autónomo: contiene `assets/index.android.bundle`.
- Fecha/hora de generación: `2026-08-01 23:41:11`.

## 11. Identidad del APK

Herramientas:

- `apkanalyzer`
- `aapt`
- `apksigner`

Resultado:

- Package/applicationId: `com.elpidioluna.mibiblioteca.dev`
- Nombre visible: `Mi Biblioteca Dev`
- versionCode: `1`
- versionName: `1.0.0`
- minSdkVersion: `24`
- targetSdkVersion: `36`
- ABI incluidas: `arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`
- Permisos principales:
  - `android.permission.CAMERA`
  - `android.permission.INTERNET`
  - `android.permission.READ_EXTERNAL_STORAGE` con `maxSdkVersion=32`
  - `android.permission.SYSTEM_ALERT_WINDOW`
  - `android.permission.VIBRATE`
  - `android.permission.WRITE_EXTERNAL_STORAGE`
  - `android.permission.ACCESS_NETWORK_STATE`
  - `com.elpidioluna.mibiblioteca.dev.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`

## 12. Firma del APK nuevo

`apksigner verify --verbose --print-certs`:

- Resultado: `Verifies`
- Esquema v2: `true`
- Número de firmantes: `1`
- Certificado SHA-256: `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`
- DN: `CN=Android Debug, OU=Android, O=Unknown, L=Unknown, ST=Unknown, C=US`

## 13. Estado de Dev instalada

Dispositivo:

- Serial: `115272548R007454`
- Estado ADB: `device`

Package instalado:

- `com.elpidioluna.mibiblioteca.dev`

Datos obtenidos por `dumpsys package`:

- versionCode: `1`
- versionName: `1.0.0`
- minSdk: `24`
- targetSdk: `36`
- firstInstallTime: `2026-07-15 00:19:57`
- lastUpdateTime: `2026-07-15 03:08:14`
- apkSigningVersion: `2`
- dataDir informado: `/data/user/0/com.elpidioluna.mibiblioteca.dev`

Se copió únicamente el APK instalado desde `pm path` a:

```text
E:\Temp\wp-12a1-dev-build\installed-dev\dev-installed.apk
```

No se accedió al `dataDir`.

## 14. Firma de Dev instalada

APK instalado copiado:

- Tamaño: `153600872` bytes.
- SHA-256: `ED89605B678B34EE2569CD3CC2AE702BB91C1B475DD430562F76F3596CEA0AAD`
- Package: `com.elpidioluna.mibiblioteca.dev`
- versionCode: `1`
- versionName: `1.0.0`
- Certificado SHA-256: `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`

## 15. Compatibilidad

Package:

- APK nuevo: `com.elpidioluna.mibiblioteca.dev`
- Dev instalada: `com.elpidioluna.mibiblioteca.dev`
- Resultado: compatible.

Firma:

- APK nuevo: `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`
- Dev instalada: `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`
- Resultado: compatible.

versionCode:

- APK nuevo: `1`
- Dev instalada: `1`
- Resultado: no es downgrade. La actualización en sitio puede evaluarse en WP-12A2 sin usar `-d`.

## 16. Variantes instaladas

Comprobación de paquetes instalados:

- `com.elpidioluna.mibiblioteca`
- `com.elpidioluna.mibiblioteca.preview`
- `com.elpidioluna.mibiblioteca.dev`
- `com.elpidioluna.mibiblioteca.scannertest`

Nota: `pm list packages` emitió además una advertencia de permisos sobre el usuario Android `999`; no impidió verificar los paquetes del usuario principal.

## 17. Confirmaciones de seguridad

- No se ejecutó `adb install`.
- No se ejecutó `adb uninstall`.
- No se ejecutó `pm clear`.
- No se abrió Producción.
- No se abrió Dev.
- No se abrió Preview.
- No se abrió Scanner Test.
- No se accedió a SQLite.
- No se accedió a preferencias.
- No se accedió a portadas.
- No se copiaron datos privados.
- El APK quedó fuera del repositorio.
- No se añadió APK ni AAB a Git.

## 18. Estado de Producción, Preview y Scanner Test

- Producción: instalada, no abierta, no modificada.
- Preview: instalada, no abierta, no modificada.
- Scanner Test: instalada, no abierta, no modificada.

## 19. Riesgos o bloqueos

Riesgos:

- `versionCode` nuevo e instalado son ambos `1`. No es downgrade, pero WP-12A2 debe detenerse si Android rechazara la actualización por política del instalador.
- La firma compatible es Android Debug. Esto es coherente con la Dev instalada actual; no debe extrapolarse a Preview ni Producción.

Bloqueos:

- Ninguno para WP-12A2.

## 20. Próximo paso

WP-12A2 — Instalación controlada exclusivamente de Dev usando:

```bash
adb install -r "E:\Temp\wp-12a1-dev-build\artifacts\mi-biblioteca-dev-wp12a1-148e165.apk"
```

Condiciones:

- checkpoint humano previo;
- no usar `-d`;
- no desinstalar;
- no ejecutar `pm clear`;
- no abrir Producción, Preview ni Scanner Test;
- validar visual y funcionalmente solo en Dev.
