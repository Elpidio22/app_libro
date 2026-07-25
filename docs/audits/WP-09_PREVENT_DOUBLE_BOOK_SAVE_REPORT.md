# WP-09 — Evitar doble alta de libros

Fecha: 2026-07-25  
Rama: `fix/wp-09-prevent-double-book-save`

## Commits

- Commit base: `cc6f8d15e281065bca4a9224afdbf3a029c7fb01`
- Commit funcional: `d7d318a946cc7abed76b2d438652b39d53f8188a`
- Commit documental: este commit (`docs: registrar resultado de WP-09`).

## Archivos modificados

- `src/app/scanner.js`
- `__tests__/scanner-double-save.test.js`
- `docs/audits/WP-09_PREVENT_DOUBLE_BOOK_SAVE_REPORT.md`

## Causa original

BUG-004: el alta de libros dependia de `saving`, un estado visual de React, para deshabilitar el boton Guardar. Dos pulsaciones rapidas podian entrar al handler antes de que React reflejara el nuevo estado visual, especialmente en libros sin ISBN donde no existe una restriccion natural de ISBN que impida duplicados.

## Flujo de alta identificado

El alta final se ejecuta en `guardarLibro()` dentro de `src/app/scanner.js`.

La carga manual y los datos completados desde el escaner comparten el mismo formulario y el mismo handler final `guardarLibro()`.

## Primer `await`

El primer `await` del flujo de alta es:

`await insertarLibro({...})`

Antes de WP-09, las validaciones de titulo, ISBN y paginas ocurrían antes de `setSaving(true)`, y el estado visual no era una barrera sincronica.

## Proteccion visual anterior

La proteccion previa era:

- `saving`
- `setSaving(true)`
- `disabled={saving}` en `PremiumButton`
- `ActivityIndicator` mientras se guardaba

Esa proteccion se conserva, pero ya no es la unica defensa contra doble pulsacion.

## Lock implementado

Se agrego `saveLockRef`, una referencia local por instancia de pantalla.

Regla:

- si `saveLockRef.current` ya esta activo, el handler retorna inmediatamente;
- si esta libre, se activa sincronicamente al entrar a `guardarLibro()`;
- no se usa variable global, singleton ni almacenamiento persistente.

## Punto de adquisicion

El lock se adquiere al inicio de `guardarLibro()`, antes de:

- validar titulo;
- validar ISBN;
- validar paginas;
- llamar a `setSaving(true)`;
- ejecutar el primer `await`.

## Punto de liberacion

El lock se libera:

- en `finally` para operaciones asincronicas que llegan a `insertarLibro()`;
- mediante liberacion diferida al microtask para validaciones sincronicas fallidas, evitando que una segunda pulsacion del mismo tick dispare una segunda alerta;
- despues de exito o error, permitiendo reintentos legitimos.

## Segunda y tercera pulsacion

Una segunda o tercera pulsacion inmediata mientras el lock esta activo:

- no vuelve a validar;
- no consulta duplicados;
- no invoca `insertarLibro`;
- no dispara otra alerta;
- no confirma portada;
- no navega ni resetea la pantalla;
- no altera el lock de la primera operacion.

## Libro sin ISBN

Se agrego prueba especifica para libro manual sin ISBN.

Resultado verificado:

- dos pulsaciones inmediatas llaman una sola vez a `insertarLibro`;
- se crea una sola fila sintetica;
- el ISBN queda `null`;
- se conserva titulo, autor, pagina inicial y estado;
- se muestra una sola alerta de exito.

No se agrego deduplicacion nueva por titulo/autor.

## Libro con ISBN

Se agrego prueba especifica con ISBN sintetico valido.

Resultado verificado:

- tres pulsaciones inmediatas llaman una sola vez a `insertarLibro`;
- se crea una sola fila sintetica;
- el ISBN se conserva;
- no hay navegacion o alerta duplicada.

No se modificaron reglas ISBN ni equivalencias existentes.

## ISBN duplicado

El comportamiento actual de duplicado se conserva: el rechazo final depende del error de unicidad de SQLite cuando el usuario guarda un ISBN ya existente.

Resultado verificado con error sintetico `UNIQUE`:

- doble pulsacion ejecuta una sola insercion efectiva;
- no se crea fila nueva;
- se muestra una sola alerta con el mensaje existente;
- el lock queda liberado para un intento posterior.

## Portada

El flujo de scanner no confirma portadas directamente; entrega `portada_url` a `insertarLibro()`, que encapsula la confirmacion/persistencia en la capa de base de datos/portadas.

Resultado verificado:

- seleccion de portada temporal sintetica;
- doble pulsacion inmediata;
- una sola optimizacion/preparacion;
- una sola llamada a `insertarLibro`;
- una sola `portada_url` temporal enviada al alta;
- cero guardados duplicados desde la pantalla.

La regresion de portadas existente sigue cubierta por `__tests__/portadas.test.js`.

## Etiquetas

El alta desde `src/app/scanner.js` no tiene UI ni handler de asignacion de etiquetas. WP-09 no agrega ni modifica esa funcionalidad.

La garantia aplicable al flujo actual es que el doble toque no puede crear dos libros a los que luego se asociarian relaciones duplicadas. Las relaciones de etiquetas existentes y el backup/import se validaron por regresion en `database` y `backup-import-service`.

## Navegacion o recarga posterior

El flujo actual no usa `router.push`, `router.replace` ni `router.back` en `guardarLibro()`. Tras exito muestra una sola alerta `Libro guardado`; su accion `Continuar` resetea el modo mediante `seleccionarModo(modo)`.

Resultado verificado:

- una sola alerta de exito;
- una sola accion posterior disponible;
- no se dispara doble reset.

## Validacion fallida

Se agrego prueba con formulario invalido.

Resultado verificado:

- cero inserciones;
- una sola alerta con el mensaje existente;
- el lock se libera;
- despues de corregir, un intento valido crea exactamente un libro.

## Fallo SQLite

Se agrego prueba con fallo sintetico de SQLite durante `insertarLibro()`.

Resultado verificado:

- una sola llamada a `insertarLibro` ante tres pulsaciones;
- cero filas sinteticas nuevas;
- una sola alerta de error;
- el lock se libera;
- un reintento posterior valido crea una sola fila.

## Fallo de portada

Se agrego prueba con `PortadaError` sintetico propagado desde `insertarLibro()`.

Resultado verificado:

- no hay ejecucion duplicada;
- se muestra una sola alerta tipada de portada;
- el lock queda liberado;
- reintento posterior valido posible.

## Reintento posterior

Queda probado despues de:

- validacion fallida;
- ISBN duplicado;
- fallo SQLite;
- fallo de portada.

## Desmontaje y remontaje

Se agrego prueba de instancia:

- primera instancia inicia un guardado pendiente;
- se desmonta;
- se monta una instancia nueva;
- la nueva instancia puede guardar;
- el lock no se comparte globalmente.

No se cancela ni revierte una persistencia ya iniciada por el mero desmontaje.

## Compatibilidad con WP-08

WP-09 no modifica `BookReadingCenter`, sus guards de montaje ni su contador de generaciones.

En `scanner.js`, las alertas de guardado siguen condicionadas por `isMountedRef.current` para operaciones asincronicas; el nuevo lock es local por instancia y no introduce estado global.

## Persistencia intacta

No se modifico:

- `src/database.js`;
- SQLite;
- esquema;
- migraciones;
- backup v7;
- portadas generales;
- sesiones de lectura;
- estadisticas;
- scanner ISBN fisico;
- proveedores bibliograficos.

## Regresion de alta

Nueva cobertura:

- doble pulsacion sin ISBN;
- triple pulsacion con ISBN;
- portada temporal;
- validacion fallida;
- ISBN duplicado;
- fallo SQLite;
- fallo de portada;
- desmontaje/remontaje.

## Regresion de backup y migraciones

Se ejecutaron pruebas dirigidas de:

- `database`;
- `backup-import-service`;
- `backup-file-service`;
- `portadas`;
- `isbn-service`;
- alta de libros.

## Versiones finales

- `DATABASE_VERSION = 8`
- `BACKUP_VERSION = 7`
- Sin migracion 9.
- Sin cambios de esquema.
- Sin cambios de formato backup v7.

## Pruebas ejecutadas

Baseline antes de modificar:

- `npm test -- --runInBand __tests__/database.test.js __tests__/portadas.test.js __tests__/isbn-service.test.js`
- Resultado: 3 suites aprobadas, 49 tests aprobados.

Pruebas dirigidas finales:

- `npm test -- --runInBand __tests__/scanner-double-save.test.js __tests__/database.test.js __tests__/portadas.test.js __tests__/isbn-service.test.js __tests__/backup-import-service.test.js __tests__/backup-file-service.test.js`
- Resultado: 6 suites aprobadas, 89 tests aprobados.

Suite completa:

- `npm test -- --runInBand`
- Resultado: 13 suites aprobadas, 231 tests aprobados.

Lint:

- `npm run lint`
- Resultado: aprobado.

Diff check:

- `git diff --check`
- Resultado: aprobado; solo avisos LF/CRLF de Windows al mostrar estado/diff.

## Estado final esperado

- Arbol limpio despues del commit documental.
- Rama subida a `origin/fix/wp-09-prevent-double-book-save`.
- Stashes intactos.
- Produccion, Dev y Preview no modificadas.
- Sin ADB, builds, APK, AAB, Gradle, EAS, Expo Doctor ni datos reales.

## ID resuelto

- BUG-004.

## IDs fuera de alcance

- BUG-001 a BUG-003.
- SCANNER-001.
- DATA-001 a DATA-005.
- SECURITY-001.
- STAT-001 a STAT-003.
- PERF-001 a PERF-004.
- TECH-001 a TECH-003.
- EXPO-001.
- FEATURE-001.
- UI, UX y A11Y no indispensables.
