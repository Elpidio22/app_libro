# WP-10F-C — Instalación controlada del puente y exportación backup v7

## Clasificación

Completado con validación visual limitada.

## Rama y HEAD

- Rama: `fix/wp-10f-b-preview-export-bridge`
- HEAD funcional del puente: `b7bfeb4fad093a6e71efd21a6860c1198f0e5104`

## APK puente instalado

- APK: `E:\Temp\wp-10f-b-local-build\output\preview-export-bridge-v2.apk`
- SHA-256: `2E9CD00470FA15093FF0819658DB577A66F6374272F4FFA27A9DA6D7EE0ABAE5`
- Package: `com.elpidioluna.mibiblioteca.preview`
- versionName: `1.0.0`
- versionCode: `2`
- Certificado SHA-256: `01507f69f2aead44adfe949d64c741b642a11bde7429e5fad0b4d03adf380900`
- `apksigner`: válido.

## Instalación

- Autorización humana: recibida.
- Comando ejecutado: `adb install -r "E:\Temp\wp-10f-b-local-build\output\preview-export-bridge-v2.apk"`
- Resultado: `Success`.
- No se usó `adb install -d`.
- No se desinstaló ninguna variante.
- No se ejecutó `pm clear`.
- No se importó ningún backup.

## Estado de Preview después de instalar

- Package: `com.elpidioluna.mibiblioteca.preview`
- versionName: `1.0.0`
- versionCode: `2`
- Certificado SHA-256 instalado: `01507f69f2aead44adfe949d64c741b642a11bde7429e5fad0b4d03adf380900`
- `database_user_version`: `no_verificado`, porque `run-as` no está disponible para esta variante.

## Primer arranque

- Preview abrió correctamente.
- Proceso vivo y `MainActivity` visible.
- Errores fatales: no detectados.
- Errores SQLite: no detectados.
- Migraciones v7/v8 reales: no detectadas.

## Backup v6 conservado

- Archivo: `mi-biblioteca-backup-2026-07-27-223402.json`
- Ruta externa: `C:\Users\ElPidio\AppData\Local\Temp\wp-10e\backup-before\mi-biblioteca-backup-2026-07-27-223402.json`
- SHA-256: `1102017706FD7A0CBB3EBD14B1BC95570CD333D8E9ACF5AEC9940473E1BEA9EC`
- JSON válido: sí.
- Versión: `6`.

## Backup v7 generado

- Archivo: `mi-biblioteca-backup-2026-07-28-020709.json`
- Ruta original en teléfono: `/sdcard/Download/Mi Biblioteca/mi-biblioteca-backup-2026-07-28-020709.json`
- Copia externa: `E:\Temp\wp-10f-c\backup-v7\mi-biblioteca-backup-2026-07-28-020709.json`
- Tamaño: `583540` bytes.
- SHA-256: `442611D9C534F1EF4F3126250330D79B66DBA844CD42C1DB731D48D8651AE5F2`
- JSON válido: sí.
- Versión: `7`.
- Original conservado: sí.

## Conteos

| Entidad | Backup v6 | Backup v7 |
| --- | ---: | ---: |
| Libros | 23 | 23 |
| Sesiones | 4 | 4 |
| Deseos | 9 | 9 |
| Etiquetas | 0 | 0 |
| Relaciones libro-etiqueta | 0 | 0 |
| Portadas | 23 | 23 |

Sesiones v7:

- Activas: 0.
- Pendientes: 0.
- Completadas: 4.

Estados de libros v7:

- `quiero leer`: 21.
- `terminado`: 1.
- `leyendo`: 1.

## Validación con importador actual

Se validó una copia externa del backup v7 contra el importador de la línea WP-10C en entorno temporal aislado.

- Resultado: aprobado.
- Suites temporales: 1.
- Tests temporales: 1 aprobado.
- Libros omitidos: 0.
- Sesiones omitidas: 0.
- Deseos omitidos: 0.
- Relaciones inválidas: 0.
- Portadas aceptadas con ruta simulada.
- No se importó sobre Preview.
- No se imprimieron datos personales.

## Validación visual limitada

Confirmación humana registrada:

- Biblioteca abre.
- La cantidad visible parece correcta.
- No se editaron datos.
- No se importó ningún backup.

Limitación: la validación visual fue limitada. No se registraron nombres, títulos, autores, notas, etiquetas, portadas ni datos personales.

## Variantes protegidas

- Producción (`com.elpidioluna.mibiblioteca`): intacta.
- Dev (`com.elpidioluna.mibiblioteca.dev`): intacta.
- Scanner Test (`com.elpidioluna.mibiblioteca.scannertest`): intacta.

## Limitaciones y riesgos residuales

- La aplicación puente parte del código histórico y no contiene la línea funcional acumulada WP-01 a WP-10C.
- Durante la validación el usuario indicó que no puede valorar un libro.
- No se afirma todavía si la valoración ausente es una regresión o una función no incluida en el puente; debe verificarse en la línea completa antes del próximo build.
- `database_user_version` no pudo verificarse por falta de `run-as`.

## Próximo paso

Preparar una actualización completa de Preview basada en la línea acumulada WP-01 a WP-10C, con `versionCode` 3 exclusivo para `com.elpidioluna.mibiblioteca.preview`, sin instalar todavía hasta verificar APK, firma y comportamiento esperado.
