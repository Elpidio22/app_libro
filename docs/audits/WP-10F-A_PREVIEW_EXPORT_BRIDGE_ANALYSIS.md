# WP-10F-A — Análisis del puente de exportación Preview

## Identificación

- Paquete: WP-10F-A — Análisis del puente de exportación Preview.
- ID: DATA-RECOVERY-001 — Recuperación segura de Preview mediante backup versión 7.
- Fecha: 2026-07-28.
- Estado: análisis completado.
- Rama: `analysis/wp-10f-a-preview-export-bridge`.
- Commit base: `95484e3e04bfdf4de0bf2685d826a21daefe2278`.
- Commit histórico instalado analizado: `72b75d6f757dca852902882dea0f7caaba067aaf`.
- Clasificación: **viable con limitaciones**.

Este paquete no implementa el puente, no construye APK, no instala nada y no usa ADB.

## Rutas inspeccionadas

- `src/database.js`
- `src/services/backupImportService.js`
- `src/services/backupFileService.js`
- `src/services/readingSessionService.js`
- `src/portadas.js`
- `src/app/_layout.js`
- `src/app/ajustes.js`
- `app.config.js`
- `app.json`
- `eas.json`
- `__tests__/database.test.js`
- `__tests__/backup-import-service.test.js`
- `__tests__/reading-sessions.test.js`
- `__tests__/backup-file-service.test.js`
- `__tests__/app-config.test.js`
- `docs/audits/WP-01_BACKUP_V7_REPORT.md`
- `docs/audits/WP-02_ATOMIC_MIGRATIONS_REPORT.md`
- `docs/audits/WP-03_SCHEMA_CONSTRAINTS_REPORT.md`
- `docs/audits/WP-10E_PREVIEW_CONTROLLED_UPDATE_REPORT.md`

## Versiones comparadas

| Línea | Commit | DATABASE_VERSION | BACKUP_VERSION / formato exportado |
| --- | --- | ---: | ---: |
| Preview instalada histórica | `72b75d6f757dca852902882dea0f7caaba067aaf` | 6 | 6 |
| Línea actual WP-10E/WP-10C acumulada | `95484e3e04bfdf4de0bf2685d826a21daefe2278` | 8 | 7 |

La Preview instalada exportó un backup versión 6. La línea actual exporta backup versión 7 y exige un esquema SQLite final `user_version = 8`.

## Diferencias de esquema

### Esquema histórico hasta versión 6

La línea histórica ya incluye:

- `mis_libros` con `uuid`, `isbn`, `titulo`, `autor`, `portada_url`, `paginas_totales`, `pagina_actual`, `estado`, `calificacion`, `notas`, `fecha_agregado`, `fecha_fin`.
- `lista_compras` con `uuid`, `estado`, `fecha_resolucion`, `libro_uuid_adquirido`.
- `etiquetas` y `libro_etiquetas`.
- FTS5 sobre `mis_libros`.
- `sesiones_lectura` con `libro_uuid`, `fecha`, `hora_inicio`, `hora_fin`, `paginas_leidas`, `pagina_inicio`, `pagina_fin`, `duracion_segundos`.
- Índice único histórico `idx_sesiones_libro_hora_inicio`.

No incluye en base versión 6:

- `mis_libros.fecha_inicio_lectura`.
- `sesiones_lectura.uuid`.
- `sesiones_lectura.estado`.
- `sesiones_lectura.origen`.
- `sesiones_lectura.nota`.
- `sesiones_lectura.duracion_acumulada_segundos`.
- `sesiones_lectura.ultimo_inicio`.
- `sesiones_lectura.pausada_en`.
- `sesiones_lectura.fecha_creacion`.
- `sesiones_lectura.fecha_actualizacion`.
- `sesiones_lectura.editada`.

### Esquema actual hasta versión 8

La línea actual agrega migración v7 y reconstrucción v8:

- v7 agrega `fecha_inicio_lectura` en libros y campos extendidos de sesiones.
- v7 genera UUID de sesión si falta.
- v7 clasifica sesiones como `activa`, `pendiente` o `completada`.
- v7 asigna origen default `cronometro`.
- v7 calcula o conserva duración acumulada.
- v7 mantiene una sola sesión activa global y convierte activas antiguas sobrantes a pendientes.
- v8 valida datos antes de reconstruir tablas con `NOT NULL`, `CHECK`, `UNIQUE` y claves foráneas más estrictas.
- v8 deja `DATABASE_VERSION = 8` y mantiene `BACKUP_VERSION = 7`.

Abrir la línea actual sobre la Preview instalada ejecutaría migraciones v7 y v8. Eso queda fuera del objetivo del puente porque modificaría la base antes de obtener un respaldo completo.

## Diferencias de exportación

El exportador histórico y el actual comparten la estructura base:

- `tipo`
- `version`
- `fecha_exportacion`
- `libros`
- `lista_compras`
- `etiquetas`
- `libro_etiquetas`
- `sesiones_lectura`

Ambos serializan libros con `portada_base64` cuando `portada_url` apunta a `file://`.

La diferencia decisiva no es la forma general del JSON, sino el contenido disponible:

- Histórica: exporta versión 6 y sesiones sin los campos extendidos.
- Actual: exporta versión 7 y espera poder preservar campos extendidos de sesiones, inicio de lectura, estados, origen, pausa, duración acumulada y edición.

## Requisitos del importador actual de backup 7

El importador actual acepta versiones `[2, 3, 4, 5, 6, 7]`, pero aplica reglas más estrictas cuando `version >= 7`.

### Libros

Para backup 7:

- `tipo` debe ser `mi-biblioteca-backup`.
- Las colecciones deben ser arrays.
- `titulo` es obligatorio.
- `uuid` válido es obligatorio en versión 7.
- `estado` debe ser uno de `quiero leer`, `leyendo`, `terminado`, `abandonado`.
- `paginas_totales`, `pagina_actual` y `calificacion` se validan numéricamente.
- `fecha_inicio_lectura` y `fecha_fin` pasan por validación de fechas.
- ISBN se normaliza y se usa para deduplicación por variantes confiables.
- Portadas Base64 se aceptan solo si contienen JPEG, PNG o WebP válido.

### Deseos

Para backup 7:

- `titulo` es obligatorio.
- `uuid` válido es obligatorio.
- `prioridad` se restringe a `alta`, `media`, `baja`.
- `estado` se restringe a `activo`, `adquirido`, `descartado`, con default `activo`.
- `fecha_resolucion` y `libro_uuid_adquirido` son dependientes del estado.

### Etiquetas y relaciones

- `etiquetas` debe ser array.
- Cada etiqueta requiere nombre no vacío.
- UUID de etiqueta se usa si es válido; si falta, el importador puede generar UUID determinístico legacy.
- `libro_etiquetas` debe referir a libro y etiqueta existentes o se omite como relación huérfana.

### Sesiones

Para backup 7:

- Debe resolverse `libro_uuid` existente.
- `fecha` debe ser local válida.
- `hora_inicio` debe ser timestamp válido.
- `uuid` de sesión válido es obligatorio para que no sea omitida.
- `estado` debe ser `activa`, `pendiente` o `completada`.
- `origen` debe ser `cronometro` o `manual`.
- Si `estado = activa`, `hora_fin` debe ser null.
- Si `estado != activa`, `hora_fin` debe existir.
- Si `estado = pendiente`, `pagina_fin` debe ser null.
- Si `estado = completada` y `pagina_inicio` existe, `pagina_fin` debe existir.
- `duracion_segundos` y `duracion_acumulada_segundos` deben ser no negativos y pasar límites de duración cuando aplica.
- `ultimo_inicio`, `pausada_en`, `fecha_creacion` y `fecha_actualizacion` deben ser timestamps válidos si están presentes.
- El importador rechaza coexistencia de una sesión activa importada con otra activa local.

## Matriz de campos

| Entidad | Campo requerido por backup 7 | Existe en backup 6 | Existe en base histórica | Existe en modelo histórico | Existe en base actual | Origen posible para puente | Valor real, derivado o default | Riesgo de pérdida | Obligatorio para importar v7 | Conclusión |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Libros | `uuid` | sí | sí | sí | sí | base histórica | real | bajo | sí | preservable |
| Libros | `titulo` | sí | sí | sí | sí | base histórica | real | bajo | sí | preservable |
| Libros | `autor` | sí | sí | sí | sí | base histórica | real/null | bajo | no | preservable |
| Libros | `isbn` | sí | sí | sí | sí | base histórica | real/null | bajo | no | preservable |
| Libros | `estado` | sí | sí | sí | sí | base histórica | real | bajo | sí | preservable si está en enum |
| Libros | `pagina_actual` | sí | sí | sí | sí | base histórica | real/default 0 | bajo | sí | preservable |
| Libros | `paginas_totales` | sí | sí | sí | sí | base histórica | real/null | bajo | no | preservable |
| Libros | `fecha_inicio_lectura` | no | no | no | sí | derivación conservadora | null o derivado desde estado/fecha | medio | no | default documentado |
| Libros | `fecha_fin` | sí | sí | sí | sí | base histórica | real/null | bajo | no | preservable |
| Libros | `notas` | sí | sí | sí | sí | base histórica | real/null | bajo | no | preservable |
| Libros | `portada_url` / `portada_base64` | sí | sí | sí | sí | base histórica + archivo local | real si archivo existe | medio | no | preservable con advertencias por archivo faltante |
| Sesiones | `uuid` | no | no | no | sí | determinístico legacy | derivado de libro + hora_inicio | medio | sí | debe generarse sin escribir en DB |
| Sesiones | `libro_uuid` | sí | sí | sí | sí | base histórica | real | bajo | sí | preservable |
| Sesiones | `fecha` | sí | sí | sí | sí | base histórica | real | bajo | sí | preservable |
| Sesiones | `hora_inicio` | sí | sí | sí | sí | base histórica | real | bajo | sí | preservable |
| Sesiones | `hora_fin` | sí | sí | sí | sí | base histórica | real/null | medio | depende estado | preservable; activa si null |
| Sesiones | `estado` | no | no | no | sí | regla compatible con migración v7 | derivado | medio | sí | debe derivarse |
| Sesiones | `origen` | no | no | no | sí | default actual | `cronometro` | bajo/medio | sí | default documentado |
| Sesiones | `nota` | no | no | no | sí | no disponible | null | bajo si no existía | no | default documentado |
| Sesiones | `pagina_inicio` | sí | sí | sí | sí | base histórica | real/null | bajo | no | preservable |
| Sesiones | `pagina_fin` | sí | sí | sí | sí | base histórica | real/null | medio | depende estado | preservable con normalización |
| Sesiones | `paginas_leidas` | sí | sí | sí | sí | base histórica | real/default 0 | bajo | sí | preservable |
| Sesiones | `duracion_segundos` | sí | sí | sí | sí | base histórica o cálculo inicio/fin | real/derivado | bajo | no | preservable |
| Sesiones | `duracion_acumulada_segundos` | no | no | no | sí | duración real/cálculo | derivado de duración o 0 activa | medio | sí por esquema actual | default documentado |
| Sesiones | `ultimo_inicio` | no | no | no | sí | hora_inicio si activa | derivado/null | medio | no | default documentado |
| Sesiones | `pausada_en` | no | no | no | sí | no disponible | null | bajo si no existía pausa | no | default documentado |
| Sesiones | `fecha_creacion` | no | no | no | sí | hora_inicio | derivado | bajo | no | default documentado |
| Sesiones | `fecha_actualizacion` | no | no | no | sí | hora_fin u hora_inicio | derivado | bajo | no | default documentado |
| Sesiones | `editada` | no | no | no | sí | default actual | 0 | bajo | sí por esquema actual | default documentado |
| Deseos | `uuid` | sí | sí | sí | sí | base histórica | real | bajo | sí en v7 | preservable |
| Deseos | `estado` | sí | sí | sí | sí | base histórica | real/default activo | bajo | sí | preservable |
| Deseos | `fecha_resolucion` | sí | sí | sí | sí | base histórica | real/null | bajo | no | preservable |
| Deseos | `libro_uuid_adquirido` | sí | sí | sí | sí | base histórica | real/null | medio si referencia rota | no | preservable con validación |
| Etiquetas | `uuid` | sí si hay etiquetas | sí | sí | sí | base histórica | real | bajo | no estricto | preservable |
| Relaciones | `libro_uuid`, `etiqueta_uuid` | sí si hay relaciones | sí | sí | sí | base histórica | real | medio si huérfanas | no | preservable con validación |
| Portadas | `portada_base64` | sí si archivo existe | archivo local | sí | sí | lectura de archivo local | real o null | medio | no | preservable si el archivo existe |

## Análisis de sesiones

La sesión histórica versión 6 representa actividad con `hora_fin` nullable. El modelo actual versión 7/8 separa estados explícitos:

- `hora_fin IS NULL` puede derivarse como `activa`.
- `hora_fin IS NOT NULL`, `pagina_fin IS NULL` y `paginas_leidas = 0` puede derivarse como `pendiente`.
- El resto puede derivarse como `completada`.

Esto coincide con la intención de la migración v7, pero en el puente debe hacerse solo en el JSON exportado, sin ejecutar `ALTER TABLE` ni `UPDATE` sobre la base viva.

La generación de `uuid` de sesión debe ser determinística para que repetir exportaciones no duplique al importar. El seed recomendado es `libro_uuid + hora_inicio`, con prefijo `legacy-session`, igual al patrón que el importador usa para versiones menores a 7.

Limitación: el histórico no puede saber si una sesión fue pausada o editada, porque esos campos no existían. Deben exportarse con defaults documentados: `pausada_en = null`, `editada = 0`, `nota = null`, `origen = cronometro`.

## Análisis de portadas

El código de portadas no difiere entre el commit histórico y HEAD dentro de las rutas inspeccionadas. El exportador de ambas líneas intenta leer `portada_url` cuando es `file://` y adjuntar `portada_base64`.

Riesgos:

- Si el archivo local no existe, el backup no puede preservar esa portada.
- El exportador histórico ya captura el error y continúa.
- El puente debe mantener esa conducta, registrar advertencia agregada y nunca listar nombres de archivos ni datos personales.

## Escrituras automáticas al iniciar

### Confirmado

- `_layout.js` llama `inicializarBaseDeDatos()` al arranque.
- El commit histórico define `DATABASE_VERSION = 6`.
- Si la base instalada ya está en `user_version = 6`, no se ejecutan migraciones de versión.
- El inicio histórico ejecuta `PRAGMA journal_mode = WAL` y `PRAGMA foreign_keys = ON`.

### Riesgo

- `PRAGMA journal_mode = WAL` puede tocar metadatos/WAL del motor SQLite, pero no debería modificar filas de usuario.
- Si la base instalada estuviera por debajo de 6, el histórico sí ejecutaría migraciones hasta 6.

### No verificado

- No se inspeccionó la base privada instalada porque `run-as` no está disponible y WP-10F-A prohíbe ADB.

Condición para WP-10F-B: el puente debe conservar `DATABASE_VERSION = 6` y agregar una prueba que falle si se invoca cualquier migración por encima de 6.

## Estrategias

### Estrategia A — recomendada

Partir del commit histórico `72b75d6f757dca852902882dea0f7caaba067aaf` y retroportar solo:

- exportador backup 7;
- helpers mínimos de normalización de sesiones;
- generación determinística de UUID de sesión;
- validación estructural del backup generado contra el importador actual;
- configuración Preview `versionCode = 2`;
- tests específicos con datos sintéticos.

Debe conservar:

- `DATABASE_VERSION = 6`;
- flujo histórico de apertura;
- ausencia de migraciones nuevas;
- package `com.elpidioluna.mibiblioteca.preview`;
- firma EAS existente mediante perfil `preview`;
- no escritura de datos durante exportación.

Esta estrategia evita abrir la base con la línea actual y por lo tanto evita migraciones v7/v8 antes del respaldo.

### Estrategia B — alto riesgo

Partir de la línea actual y evitar temporalmente migraciones no es recomendable:

- `inicializarBaseDeDatos()` actual está diseñado para migrar hasta `DATABASE_VERSION = 8`.
- La validación v8 rechaza datos incompatibles y puede dejar la app bloqueada antes de exportar.
- Saltarse migraciones desde la línea actual implicaría introducir un modo especial peligroso de apertura, contrario al diseño de integridad.
- El código actual de UI y sesiones espera columnas v7/v8.

Conclusión: Estrategia B no es apta salvo como último recurso y requeriría más cambios de los aceptables.

## Archivos mínimos propuestos para WP-10F-B

| Archivo | Motivo | Cambio mínimo | Dependencia | Riesgo | Test necesario |
| --- | --- | --- | --- | --- | --- |
| `src/database.js` en base histórica | Exportar backup 7 sin migrar | Mantener `DATABASE_VERSION = 6`, subir solo formato exportado a 7 y transformar snapshot en memoria | helpers locales | medio | exportación v7 desde esquema histórico |
| `src/services/backupImportService.js` o helper mínimo nuevo | Reusar reglas de normalización compatibles | Copiar solo constantes/validadores pequeños necesarios o testear contra importador actual desde fixture | `readingSessionService` si se retroporta | medio | backup generado aceptado por importador actual |
| `src/services/readingSessionService.js` o helper local mínimo | Estados/orígenes/duración | Definir `activa`, `pendiente`, `completada`, `cronometro`, `manual` y validación de duración si hace falta | ninguno | bajo | derivación de sesiones sintéticas |
| `app.config.js` | Variante Preview puente | `versionCode = 2` solo para Preview puente | EAS profile preview | bajo | app-config Preview aislado |
| `__tests__/preview-export-bridge.test.js` | Prueba integral sintética | Crear DB v6 sintética, exportar v7, validar/importar en modelo actual | mocks SQLite/FileSystem | medio | round-trip v6 → backup7 → actual |
| `__tests__/app-config.test.js` | Aislamiento Android | Confirmar Preview versionCode 2 y otras variantes intactas | config existente | bajo | versionCode exclusivo |

No se recomienda modificar scanner, estadísticas, UI general, sesiones funcionales, dependencias, migraciones ni esquema SQLite.

## Pruebas requeridas para WP-10F-B

1. Exportación backup 7 desde datos con esquema histórico.
2. No ejecución de migraciones por encima de `DATABASE_VERSION = 6`.
3. `DATABASE_VERSION` histórica intacta.
4. Preservación de UUID de libros y deseos.
5. Preservación de fechas históricas disponibles.
6. Preservación de notas de libros.
7. Preservación de sesiones con UUID determinístico exportado.
8. Preservación de deseos.
9. Preservación de etiquetas y relaciones.
10. Preservación de portadas cuando el archivo existe.
11. Importación del backup generado en una base actual vacía.
12. Comparación de conteos agregados.
13. Comparación de valores no personales.
14. App-config exclusivo de Preview.
15. `versionCode = 2` solo para el puente.
16. Caso de sesión activa histórica exportada como `estado = activa`.
17. Caso de sesión pendiente derivada.
18. Caso de portada faltante con advertencia no fatal.

Las pruebas deben ejecutarse primero con datos sintéticos.

## Plan de versionCode

- Preview instalada actual: `versionCode = 1`.
- Puente de exportación WP-10F-B: `versionCode = 2`.
- Línea completa WP-10C posterior: `versionCode = 3`.

El APK `preview-v2.apk` generado durante WP-10E no debe instalarse si el puente ocupa `versionCode = 2`. Después del puente, la línea WP-10C debe reconstruirse con `versionCode = 3`.

## Riesgos y limitaciones

- No se pudo validar la base privada real por `run-as`; WP-10F-A es análisis, no recuperación efectiva.
- Backup versión 6 disponible no preserva campos v7 explícitos de sesión.
- Los campos de pausa, edición, nota de sesión y origen no existían históricamente; solo pueden exportarse por default documentado.
- `fecha_inicio_lectura` de libros no existe históricamente; debe ser `null` o derivada conservadoramente.
- Portadas dependen de que los archivos locales sigan existiendo.
- Si la base instalada no está realmente en `user_version = 6`, el puente debe detenerse o demostrar con test/control que no migrará datos.
- No alcanza con declarar `version: 7`; el JSON debe ser aceptado por el importador actual y preservar relaciones.

## Veredicto

**Viable con limitaciones.**

Existe una retroportación mínima razonable que puede producir un backup versión 7 aceptado por la línea actual sin migrar la base, siempre que:

- se parta del commit histórico;
- se conserve `DATABASE_VERSION = 6`;
- las transformaciones se hagan solo en memoria al exportar;
- los campos inexistentes se deriven o completen con defaults documentados;
- se pruebe con datos sintéticos antes de tocar el dispositivo;
- el APK puente use package y firma Preview con `versionCode = 2`.

No es viable declararlo “viable pleno” porque algunos campos v7 no existen en la base histórica y necesariamente requieren derivación/default.

## Condiciones concretas para continuar WP-10F-B

- Crear rama específica desde `72b75d6f757dca852902882dea0f7caaba067aaf`.
- No tomar como base la línea actual.
- Mantener `DATABASE_VERSION = 6`.
- Implementar exportación v7 sin migraciones.
- Agregar pruebas sintéticas obligatorias.
- Configurar `versionCode = 2` solo para Preview puente.
- Construir con EAS profile `preview` y credenciales remotas existentes.
- Verificar APK puente antes de instalar.
- No instalar el APK WP-10E `preview-v2.apk`.

## Condiciones de detención para WP-10F-B

- Cualquier cambio que requiera migrar la base instalada.
- Cualquier escritura automática sobre libros, sesiones, progreso, fechas, notas, deseos, etiquetas o portadas.
- Imposibilidad de generar backup 7 aceptado por el importador actual.
- Pérdida de UUID o relaciones.
- Portadas no recuperables sin advertencia clara.
- Package distinto a `com.elpidioluna.mibiblioteca.preview`.
- Firma distinta a la Preview instalada.
- Necesidad de `versionCode = 2` para otro APK que no sea el puente.
- Pruebas sintéticas fallidas.
