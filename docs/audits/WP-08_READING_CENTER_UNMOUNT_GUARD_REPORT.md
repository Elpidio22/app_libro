# WP-08 — Evitar actualizaciones tardías del centro de lectura

Fecha: 2026-07-24  
Rama: `fix/wp-08-reading-center-unmount-guard`

## Commits

- Commit base: `ef5d8259e148ddac8996638adc3f47271048df7c`
- Commit funcional: `a13836c3e23c8ab383321293069886d6e25a643d`
- Commit documental: este commit (`docs: registrar resultado de WP-08`).

## Archivos modificados

- `src/components/BookReadingCenter.js`
- `__tests__/book-reading-center-lifecycle.test.js`
- `docs/audits/WP-08_READING_CENTER_UNMOUNT_GUARD_REPORT.md`

## Causa original

BUG-003: `BookReadingCenter` podia completar cargas asincronicas despues del desmontaje o despues de que una carga mas nueva ya hubiera quedado vigente. Eso podia provocar `setState` tardio, errores obsoletos en consola, datos stale de otro libro o recargas visuales fuera de contexto.

## Cargas asincronicas identificadas

La carga principal del componente ejecuta en paralelo:

- `obtenerSesionesDeLibro(book.uuid)`
- `obtenerSesionActiva(book.uuid)`

Tambien se ejecuta una recarga despues de acciones validas mediante el wrapper `locked`.

## Disparadores de carga

- Montaje inicial del centro de lectura.
- Cambio de `book.uuid`.
- Recarga posterior a acciones como iniciar, pausar, reanudar, cerrar, editar, eliminar o agregar sesiones.

## Setters y efectos protegidos

Se protegieron contra desmontaje o carga obsoleta:

- `setSessions`
- `setActive`
- `setElapsed`
- `setBusy`
- `Alert.alert` disparado por acciones asincronicas
- `onReload` posterior a recargas internas

El intervalo del cronometro tambien valida que el componente siga montado antes de actualizar `elapsed`.

## Manejo anterior

Antes de WP-08:

- no existia cleanup explicito para invalidar cargas pendientes;
- no existia contador de generacion para descartar respuestas obsoletas;
- un error de una carga vieja podia llegar a `console.error`;
- una respuesta vieja podia intentar escribir estado despues de una carga posterior;
- `locked` podia intentar alertar o limpiar `busy` despues del desmontaje.

## Mecanismo aplicado

Se agrego `mountedRef` como marca sincronica de vida del componente.

Se agrego `loadGenerationRef` como contador de generaciones de carga. Cada ejecucion de `load` recibe un identificador propio; al resolver o fallar, solo puede actuar si sigue siendo la generacion vigente y si el `book.uuid` capturado coincide con el actual.

## Politica de ultima carga vigente

La carga mas reciente gana. Una carga anterior que resuelve tarde o falla tarde se descarta sin mutar estado ni registrar errores obsoletos.

Los errores de la carga vigente no se silencian: mantienen el comportamiento diagnostico actual mediante `console.error`.

## Casos cubiertos

- Desmontaje durante una carga: no hay alerta ni error tardio.
- Error despues del desmontaje: se ignora.
- Dos cargas superpuestas: gana la ultima.
- Error obsoleto luego de una carga nueva exitosa: no tapa los datos vigentes.
- Error vigente: se reporta en consola.
- Cambio de libro: no conserva historial del libro anterior.
- Desmontar y remontar: las instancias no comparten vigencia.
- Accion valida: puede recargar datos vigentes sin quedar bloqueada.

## Estado de loading

El componente no tenia un estado de carga dedicado para la carga inicial. WP-08 no agrego UI nueva. El estado transaccional existente `busy` queda protegido para evitar limpieza tardia despues del desmontaje.

## Persistencia y datos

No se modifico:

- SQLite;
- migraciones;
- funciones de persistencia;
- formato de backup;
- importacion/exportacion;
- sesiones activas;
- sesiones completadas;
- resumenes;
- dashboard;
- scanner ISBN;
- variantes Android.

## Regresiones

WP-06 sigue cubierto por `__tests__/reading-sessions.test.js`:

- limite de sesion larga;
- cierre con duracion corregida;
- pausa y reanudacion;
- descarte de sesiones activas;
- `MAX_SESSION_SECONDS = 43200`.

WP-07 sigue cubierto por `__tests__/reading-sessions.test.js` y `__tests__/database.test.js`:

- edicion de nota sin alterar segundos;
- edicion de paginas sin alterar segundos;
- edicion de fecha/hora conservando duracion;
- modificacion explicita de duracion;
- rechazo de duracion invalida.

Backup y migraciones siguen cubiertos por la suite completa. No cambiaron:

- `DATABASE_VERSION = 8`
- `BACKUP_VERSION = 7`
- sin migracion 9.

## Pruebas ejecutadas

Baseline antes de modificar:

- `npm test -- --runInBand __tests__/reading-sessions.test.js __tests__/database.test.js`
- Resultado: 2 suites aprobadas, 105 tests aprobados.

Pruebas dirigidas despues de implementar:

- `npm test -- --runInBand __tests__/book-reading-center-lifecycle.test.js __tests__/reading-sessions.test.js __tests__/database.test.js`
- Resultado final dirigido: 3 suites aprobadas, 112 tests aprobados.

Suite completa:

- `npm test -- --runInBand`
- Resultado: 12 suites aprobadas, 223 tests aprobados.

Lint:

- `npm run lint`
- Resultado: aprobado.

Diff check:

- `git diff --check`
- Resultado: aprobado; solo avisos LF/CRLF de Windows al mostrar diffs.

## Estado final esperado

- Arbol limpio despues del commit documental.
- Rama subida a `origin/fix/wp-08-reading-center-unmount-guard`.
- Stashes intactos.
- Produccion, Dev y Preview no modificadas.
- Sin ADB, builds, APK, AAB, Gradle, EAS, Expo Doctor ni datos reales.

## ID resuelto

- BUG-003.

## IDs fuera de alcance

- BUG-001.
- BUG-004.
- DATA-001 a DATA-005.
- SECURITY-001.
- STAT-001 a STAT-003.
- SCANNER-001.
- PERF-001 a PERF-004.
- TECH-001 a TECH-003.
- EXPO-001.
