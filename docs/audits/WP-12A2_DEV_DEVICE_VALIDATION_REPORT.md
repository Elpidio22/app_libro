# WP-12A2 — Instalación y validación física controlada exclusivamente en Dev

Fecha: 2026-08-01

## 1. Estado

Detenido durante la validación física.

La instalación Dev fue exitosa, pero la aplicación no pudo superar la pantalla de inicialización por un error de integridad SQLite en la base existente de Dev.

No se cerraron `UX-003` ni `UI-005`.

## 2. Rama y SHA base

- Rama inicial: `build/wp-12a1-dev-artifact`
- HEAD inicial: `4982d711882ff93a9b46f39cbc3cb9aa52c79656`
- Rama creada: `test/wp-12a2-dev-device-validation`

## 3. APK utilizada

Ruta:

```text
E:\Temp\wp-12a1-dev-build\artifacts\mi-biblioteca-dev-wp12a1-148e165.apk
```

SHA-256:

```text
667A978372C3114DE54B5A890CFEEFD02AD1AA9FA466EEFD9048C7AF70473A5B
```

Identidad reverificada antes de instalar:

- Package: `com.elpidioluna.mibiblioteca.dev`
- Nombre visible: `Mi Biblioteca Dev`
- versionCode: `1`
- versionName: `1.0.0`
- Firma SHA-256: `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`

## 4. Dispositivo

- Serial esperado: `115272548R007454`
- Estado ADB: `device`

## 5. Estado previo de Dev

- Package: `com.elpidioluna.mibiblioteca.dev`
- versionCode: `1`
- versionName: `1.0.0`
- firstInstallTime: `2026-07-15 00:19:57`
- lastUpdateTime: `2026-07-15 03:08:14`
- Firma SHA-256: `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`
- dataDir informado: `/data/user/0/com.elpidioluna.mibiblioteca.dev`

Se copió únicamente el APK instalado para verificar firma. No se accedió a SQLite, preferencias ni portadas.

## 6. Resultado exacto de instalación

Comando ejecutado:

```bash
adb -s 115272548R007454 install -r "E:\Temp\wp-12a1-dev-build\artifacts\mi-biblioteca-dev-wp12a1-148e165.apk"
```

Resultado:

```text
Performing Streamed Install
Success
```

No se usó:

- `-d`;
- `-t`;
- `--user`;
- `adb uninstall`;
- `pm clear`.

## 7. Estado posterior de Dev

- Package: `com.elpidioluna.mibiblioteca.dev`
- versionCode: `1`
- versionName: `1.0.0`
- firstInstallTime: `2026-07-15 00:19:57`
- lastUpdateTime: `2026-08-01 23:54:36`
- Firma SHA-256: `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`
- dataDir informado: `/data/user/0/com.elpidioluna.mibiblioteca.dev`

Conclusión:

- Dev fue actualizada en sitio.
- `firstInstallTime` se conservó.
- `lastUpdateTime` cambió.
- Package y firma permanecen compatibles.

## 8. Apertura exclusiva de Dev

Launcher resuelto:

```text
com.elpidioluna.mibiblioteca.dev/.MainActivity
```

Comando ejecutado:

```bash
adb -s 115272548R007454 shell am start -n com.elpidioluna.mibiblioteca.dev/.MainActivity
```

`dumpsys activity` confirmó como actividad reanudada:

```text
com.elpidioluna.mibiblioteca.dev/.MainActivity
```

No se abrió Producción, Preview ni Scanner Test desde WP-12A2.

## 9. Bloqueo encontrado

La UI de Dev mostró:

```text
La biblioteca permanece sellada
SQLite no pudo inicializar la biblioteca: La base contiene sesiones con identificadores inválidos. No se aplicó la migración del esquema.
```

Evidencia visual externa:

```text
E:\Temp\wp-12a2-dev-validation\screenshots\dev-sqlite-init-blocker.png
```

La captura quedó fuera del repositorio.

## 10. Libro sintético

No se creó ni reutilizó libro sintético.

Motivo: la app no permitió acceder a Biblioteca ni al detalle del libro por el bloqueo de inicialización SQLite.

## 11. Resultado sin sesión

No verificado.

Motivo: bloqueo SQLite al abrir Dev.

## 12. Resultado de `Ver centro de lectura`

No verificado.

Motivo: bloqueo SQLite al abrir Dev.

## 13. Resultado de inicio de sesión

No verificado.

Motivo: bloqueo SQLite al abrir Dev.

## 14. Resultado del controlador activo

No verificado.

Motivo: bloqueo SQLite al abrir Dev.

## 15. Resultado de pausa

No verificado.

Motivo: bloqueo SQLite al abrir Dev.

## 16. Tiempo pausado antes/después

No verificado.

Motivo: no se pudo iniciar una sesión sintética.

## 17. Force-stop y reapertura

No ejecutado como parte del flujo de sesión.

Motivo: no existía sesión sintética activa o pausada para recuperar.

## 18. Reanudación, detención y descarte

No verificado.

Motivo: no se pudo iniciar sesión por bloqueo SQLite.

## 19. Contenido, teclado, safe area y altura real

No verificado.

Motivo: no se pudo acceder a la ficha del libro.

## 20. Confirmación visual del usuario

No solicitada para cierre de `UX-003` y `UI-005`.

Motivo: la validación funcional quedó bloqueada antes de llegar al flujo visual.

## 21. Limpieza del dato sintético

No aplicó.

No se creó libro sintético ni sesión sintética.

## 22. Datos reales

No se modificaron datos reales mediante la interfaz.

No se accedió a:

- SQLite;
- preferencias;
- portadas;
- `dataDir`;
- archivos privados.

La única modificación aplicada al dispositivo fue la actualización en sitio del APK Dev autorizada por el paquete.

## 23. Estado de variantes protegidas

Paquetes instalados observados:

- `com.elpidioluna.mibiblioteca`
- `com.elpidioluna.mibiblioteca.preview`
- `com.elpidioluna.mibiblioteca.dev`
- `com.elpidioluna.mibiblioteca.scannertest`

Producción:

- no abierta;
- no modificada por WP-12A2.

Preview:

- no abierta;
- no modificada por WP-12A2.

Scanner Test:

- no abierta;
- no modificada por WP-12A2.

## 24. Estado final de IDs

- `UX-003`: implementado, pendiente de validación física.
- `UI-005`: implementado/consolidado, pendiente de validación física.

No se marcaron como resueltos físicamente.

## 25. Defectos o riesgos encontrados

`WP12A2-BLOCKER-001` — La base instalada de Dev contiene sesiones con identificadores inválidos.

- Severidad: bloqueante para validación física en Dev.
- Evidencia: mensaje de arranque de la app.
- Impacto: impide acceder a Biblioteca y detalle del libro.
- Acción mínima recomendada: definir un paquete separado para preparar una Dev validable sin destruir datos inesperadamente. Opciones posibles: backup/export de Dev si abre con versión compatible, limpieza autorizada de Dev si sus datos son descartables, o instalación en otra variante sintética.
- No corregir dentro de WP-12A2.

## 26. Próximo paso

Definir un paquete específico de recuperación/preparación de Dev antes de repetir la validación física.

WP-12A2 no puede aprobarse con la base Dev actual.
