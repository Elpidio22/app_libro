# WP-10E — Actualización controlada de Preview

## Estado final

**Clasificación:** Detenido antes de instalar.

WP-10E preparó y verificó un APK nuevo de Preview con `versionCode` incremental, pero la instalación fue detenida por criterio de integridad de datos.

## Rama y commits

- Rama: `chore/wp-10e-preview-controlled-update`
- Commit funcional: `917590e70050d7b8aded5de03dea3d948f8402b1`
- Upstream: `origin/chore/wp-10e-preview-controlled-update`

## APK nuevo verificado

- Ruta externa: `C:\Users\ElPidio\AppData\Local\Temp\wp-10e\new\preview-v2.apk`
- Package: `com.elpidioluna.mibiblioteca.preview`
- versionName: `1.0.0`
- versionCode: `2`
- SHA-256: `14712AD21D0FB916B5802B2B7202491D29361493648AE16CD56BEA9E2F251ECC`
- Certificado SHA-256: `01507f69f2aead44adfe949d64c741b642a11bde7429e5fad0b4d03adf380900`
- `apksigner`: válido

El APK nuevo es técnicamente compatible con la Preview instalada por package, firma y versionCode incremental. No debe instalarse sin una estrategia de recuperación suficiente.

## Preview instalada

- Package: `com.elpidioluna.mibiblioteca.preview`
- versionName: `1.0.0`
- versionCode: `1`
- Certificado SHA-256: `01507f69f2aead44adfe949d64c741b642a11bde7429e5fad0b4d03adf380900`
- Estado: no fue actualizada

## Respaldo previo localizado

- Archivo: `mi-biblioteca-backup-2026-07-27-223402.json`
- Ruta original: `/sdcard/Download/Mi Biblioteca/mi-biblioteca-backup-2026-07-27-223402.json`
- Copia externa: `C:\Users\ElPidio\AppData\Local\Temp\wp-10e\backup-before\mi-biblioteca-backup-2026-07-27-223402.json`
- Fecha: `2026-07-27 22:34:09 -0300`
- Tamaño: `581218` bytes
- SHA-256: `1102017706FD7A0CBB3EBD14B1BC95570CD333D8E9ACF5AEC9940473E1BEA9EC`
- JSON válido: sí
- backupVersion: `6`
- Calidad: insuficiente para WP-10E

### Conteos agregados del respaldo

- Libros: `23`
- Sesiones: `4`
- Deseos: `9`
- Etiquetas: `0`
- Relaciones libro-etiqueta: `0`
- Referencias de portadas: `23`
- Sesiones activas: `no_verificado`
- Sesiones pendientes: `no_verificado`
- Libros por estado:
  - `quiero leer`: `21`
  - `terminado`: `1`
  - `leyendo`: `1`

## Recuperación privada

- Preview debuggable: no
- `run-as`: no disponible
- Error exacto: `run-as: package not debuggable: com.elpidioluna.mibiblioteca.preview`
- Snapshot privado: no creado
- `database_user_version`: `no_verificado`
- `integrity_check`: no ejecutado
- `foreign_key_check`: no ejecutado

## Motivo principal de detención

El único backup previo disponible es versión 6 y no garantiza los campos vigentes necesarios. La Preview instalada no es debuggable y `run-as` no permite crear un snapshot privado consistente. Por integridad de datos no se autorizó ni ejecutó la instalación.

## Garantías de no intervención

- Preview no fue actualizada.
- No se ejecutó `adb install`.
- No se desinstaló ninguna variante.
- No se ejecutó `pm clear`.
- No se abrió ni modificó Producción.
- No se abrió ni modificó Dev.
- No se abrió ni modificó Scanner Test.
- Los artefactos permanecen fuera del repositorio.
- No se borraron artefactos externos.
- No se modificaron stashes.
- No se hizo merge a `main`.

## Validación registrada

- Ascendencia WP-01 a WP-10C: confirmada.
- Suite completa: 16 suites y 249 tests aprobados.
- `app-config`: 1 suite y 7 tests aprobados.
- Lint: aprobado.
- `git diff --check`: aprobado.
- Árbol: limpio.
- Stashes: intactos.

## Próximo paquete recomendado

Crear un paquete independiente de recuperación/exportación intermedia, basado en la versión actualmente instalada, cuyo único objetivo sea generar un backup versión 7 completo antes de actualizar a la línea WP-10C.

Ese paquete no forma parte de WP-10E y no fue implementado aquí.
