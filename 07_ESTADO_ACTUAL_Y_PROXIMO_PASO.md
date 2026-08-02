# Estado actual y próximo paso

## Estado actual

WP-12A2 fue detenido durante la validación física en Dev.

Resultado:

- APK Dev de WP-12A1 instalada correctamente en sitio.
- Dev abrió como package correcto.
- La validación funcional/visual no pudo continuar porque SQLite bloqueó el arranque con datos instalados incompatibles.

Rama:

- `test/wp-12a2-dev-device-validation`

APK utilizada:

- Ruta: `E:\Temp\wp-12a1-dev-build\artifacts\mi-biblioteca-dev-wp12a1-148e165.apk`
- SHA-256: `667A978372C3114DE54B5A890CFEEFD02AD1AA9FA466EEFD9048C7AF70473A5B`
- Package: `com.elpidioluna.mibiblioteca.dev`
- Nombre visible: `Mi Biblioteca Dev`
- versionCode: `1`
- versionName: `1.0.0`
- Firma SHA-256: `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`

Instalación:

- Comando: `adb -s 115272548R007454 install -r "E:\Temp\wp-12a1-dev-build\artifacts\mi-biblioteca-dev-wp12a1-148e165.apk"`
- Resultado: `Performing Streamed Install` / `Success`
- `firstInstallTime` Dev antes/después: `2026-07-15 00:19:57` / `2026-07-15 00:19:57`
- `lastUpdateTime` Dev antes/después: `2026-07-15 03:08:14` / `2026-08-01 23:54:36`
- No se usó `-d`.
- No se desinstaló.
- No se ejecutó `pm clear`.

Bloqueo:

```text
La biblioteca permanece sellada
SQLite no pudo inicializar la biblioteca: La base contiene sesiones con identificadores inválidos. No se aplicó la migración del esquema.
```

Evidencia externa:

- `E:\Temp\wp-12a2-dev-validation\screenshots\dev-sqlite-init-blocker.png`

Estado de validación:

- No se creó libro sintético.
- No se inició sesión sintética.
- No se modificaron datos reales por UI.
- No se pudo validar `Iniciar sesión de lectura`.
- No se pudo validar `Ver centro de lectura`.
- No se pudo validar controlador compacto.
- No se pudo validar pausa/reanudación/detención.
- No se pudo validar teclado, safe area ni contenido inferior.
- No se solicitó confirmación visual final del usuario.

IDs:

- `UX-003`: implementado, pendiente de validación física.
- `UI-005`: implementado/consolidado, pendiente de validación física.

Variantes:

| Variante | Package | Estado WP-12A2 |
|---|---|---|
| Producción | `com.elpidioluna.mibiblioteca` | no abierta ni modificada |
| Dev | `com.elpidioluna.mibiblioteca.dev` | actualizada en sitio; bloqueada por SQLite al abrir |
| Preview/Prueba | `com.elpidioluna.mibiblioteca.preview` | no abierta ni modificada |
| Scanner Test | `com.elpidioluna.mibiblioteca.scannertest` | no abierta ni modificada |

## Próximo paso recomendado

Crear un paquete específico para preparar una Dev validable antes de repetir WP-12A2.

Opciones a decidir explícitamente:

1. Si los datos de Dev son descartables, autorizar una limpieza controlada de Dev y repetir la validación con datos sintéticos.
2. Si los datos de Dev deben preservarse, crear un paquete de recuperación/exportación compatible antes de limpiar o migrar.
3. Si se prefiere aislar más, crear una variante temporal nueva dedicada a validación visual sin tocar Dev.

No actualizar Preview ni Producción hasta completar una validación física exitosa.
