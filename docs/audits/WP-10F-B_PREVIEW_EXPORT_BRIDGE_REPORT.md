# WP-10F-B — Implementación del puente de exportación Preview

## Identificación

- Paquete: WP-10F-B — Implementación del puente de exportación Preview.
- ID: DATA-RECOVERY-001 — Generación segura de backup versión 7 desde esquema histórico.
- Fecha: 2026-07-28.
- Rama: `fix/wp-10f-b-preview-export-bridge`.
- Commit base histórico: `72b75d6f757dca852902882dea0f7caaba067aaf`.
- Commit funcional: `42f1b22b5dbade634c8bd15d6d2c307b0ce6c782`.

## Objetivo cumplido

Se implementó una aplicación puente basada en el código histórico de la Preview instalada. El puente conserva el esquema SQLite histórico y exporta un backup versión 7 compatible con el importador actual.

No se instaló ninguna aplicación, no se usó ADB, no se abrió ninguna variante y no se construyó todavía en el momento de este reporte documental.

## Archivos modificados

- `src/database.js`
- `app.config.js`
- `__tests__/app-config.test.js`
- `__tests__/database.test.js`
- `__tests__/preview-export-bridge.test.js`

No se modificaron scanner, estadísticas, UI general, proveedores, dependencias, esquema SQLite ni migraciones.

## Versiones

- `DATABASE_VERSION`: `6`
- `BACKUP_VERSION` exportado: `7`
- Package Preview: `com.elpidioluna.mibiblioteca.preview`
- versionName: `1.0.0`
- versionCode Preview puente: `2`

La versión de base y la versión de backup quedan separadas explícitamente:

- base SQLite histórica: versión 6;
- documento exportado: versión 7.

## Transformaciones del exportador

La exportación sigue siendo de solo lectura sobre SQLite.

El snapshot se obtiene con `SELECT` dentro de una transacción exclusiva y las transformaciones se aplican únicamente en memoria antes de serializar el JSON.

### Libros

Se preservan directamente los campos históricos existentes:

- `uuid`;
- ISBN;
- título;
- autor;
- portada;
- páginas totales;
- progreso;
- estado;
- calificación;
- notas;
- fecha de agregado;
- fecha de finalización.

`fecha_inicio_lectura` se exporta como `null` cuando el esquema histórico no provee evidencia suficiente. No se escribe en SQLite.

### Sesiones

Las sesiones históricas se enriquecen en memoria para backup versión 7:

- `uuid`: determinístico con patrón `legacy-session`, usando `libro_uuid` + `hora_inicio`.
- `estado`: derivado.
- `origen`: default `cronometro`.
- `nota`: default `null`.
- `duracion_acumulada_segundos`: derivada desde duración histórica o `0` para activa.
- `ultimo_inicio`: `hora_inicio` solo para sesión activa.
- `pausada_en`: default `null`.
- `fecha_creacion`: `hora_inicio`.
- `fecha_actualizacion`: `hora_fin` o `hora_inicio`.
- `editada`: default `0`.

Reglas de estado:

- `hora_fin IS NULL` → `activa`.
- `hora_fin IS NOT NULL`, `pagina_fin IS NULL` y `paginas_leidas = 0` → `pendiente`.
- resto → `completada`.

No se usan UUID aleatorios para sesiones históricas.

### Deseos, etiquetas y relaciones

Se preservan los UUID y relaciones existentes. No se reparan datos dentro de SQLite.

### Portadas

Se conserva la exportación Base64 histórica. Las portadas locales válidas se incorporan. Si una portada no existe o falla su lectura, el backup continúa y registra una advertencia agregada:

- `advertencias_exportacion.portadas_no_incluidas`

No se registran nombres privados de archivos.

## Escrituras SQLite durante exportación

Prueba sintética confirmó que durante `crearDocumentoBackupJSON()` no se ejecutan:

- `INSERT`;
- `UPDATE`;
- `DELETE`;
- `ALTER TABLE`;
- `execAsync`;
- `runAsync`.

La exportación no cambia `PRAGMA user_version`, que permanece en `6`.

## Pruebas sintéticas

Archivo principal:

- `__tests__/preview-export-bridge.test.js`

Cobertura implementada:

- `DATABASE_VERSION = 6`.
- `BACKUP_VERSION = 7`.
- No migraciones por encima de 6.
- Exportación sin escrituras SQLite.
- Preservación de UUID de libros y deseos.
- UUID de sesiones determinístico.
- Dos exportaciones iguales producen los mismos UUID.
- Fechas históricas disponibles preservadas.
- Notas de libros preservadas.
- Sesión activa transformada correctamente.
- Sesión completada transformada correctamente.
- Sesión pendiente transformada correctamente.
- Defaults de origen, pausa, nota y editada.
- Duración acumulada derivada.
- Deseos preservados.
- Etiquetas y relaciones preservadas.
- Portada válida incorporada.
- Portada ausente no aborta exportación.
- Preview resuelve package correcto y versionCode 2.
- Otras variantes no reciben versionCode 2.

## Validación contra importador actual

Se creó un worktree temporal fuera del repositorio principal basado en:

- `95484e3e04bfdf4de0bf2685d826a21daefe2278`

Se generó un fixture sintético fuera de ambos repositorios:

- `C:\Users\ElPidio\AppData\Local\Temp\wp-10f-b\bridge-backup-v7-synthetic.json`

El fixture fue validado con el importador actual real mediante una prueba temporal no commiteada. Resultado:

- Importación aceptada.
- Libros conservados.
- Sesiones aceptadas.
- Deseos aceptados.
- Etiquetas y relaciones aceptadas.
- Portada Base64 JPEG válida aceptada.
- Ningún registro omitido inesperadamente.
- Worktree temporal removido con `git worktree remove --force`.

### Conteos sintéticos

Antes de importar:

- Libros: `2`
- Sesiones: `3`
- Deseos: `1`
- Etiquetas: `1`
- Relaciones libro-etiqueta: `1`

Después de importar en línea actual:

- Libros: `2`
- Sesiones: `3`
- Deseos: `1`
- Etiquetas: `1`
- Relaciones libro-etiqueta: `1`

Resultado del test temporal:

- 1 suite aprobada.
- 1 test aprobado.

## App config

Preview puente resuelve:

- package: `com.elpidioluna.mibiblioteca.preview`
- versionName: `1.0.0`
- versionCode: `2`
- scheme: `mi-biblioteca-preview`
- nombre visible: `Mi Biblioteca Prueba`

Producción y Development no heredan `versionCode = 2`.

Scanner Test no existe como variante explícita en el commit histórico usado como base; no fue agregado para evitar ampliar el alcance del puente.

## Resultados de pruebas

### Pruebas dirigidas

Comando:

`npm test -- --runInBand __tests__/preview-export-bridge.test.js __tests__/app-config.test.js __tests__/database.test.js`

Resultado:

- 3 suites aprobadas.
- 24 tests aprobados.

### Suite completa histórica

Comando:

`npm test -- --runInBand`

Resultado:

- 11 suites aprobadas.
- 121 tests aprobados.

### Lint

Comando:

`npx expo lint`

Resultado: aprobado.

### git diff --check

Resultado: aprobado.

Avisos observados: conversiones LF → CRLF normales de Windows.

## Riesgos residuales

- El puente todavía no fue construido por EAS al momento de crear este reporte.
- El APK puente todavía no fue descargado, verificado ni instalado.
- La base real instalada no pudo inspeccionarse por `run-as` porque Preview no es debuggable.
- Campos que no existían en esquema histórico se exportan con defaults documentados.
- Si la base instalada no está en `user_version = 6`, el puente podría ejecutar migraciones históricas hasta 6.

## Confirmaciones de seguridad

- No se usó ADB.
- No se instaló nada.
- No se abrió Preview.
- No se abrió Producción.
- No se abrió Dev.
- No se abrió Scanner Test.
- No se modificaron stashes.
- No se copiaron backups, APK, SQLite, portadas ni credenciales al repositorio.
- No se ejecutó `eas credentials`.
- No se creó ni reemplazó keystore.
- No se hizo merge a `main`.

## Próximo paso

Construir el APK puente con EAS profile `preview`, usando credenciales remotas existentes, sin instalarlo. Luego, en WP-10F-C, descargar y verificar el APK antes de pedir autorización explícita para instalarlo y generar el backup versión 7 desde Preview.
