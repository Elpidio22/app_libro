# WP-12H — Consolidación de arquitectura del detalle de libro y Centro de lectura

Fecha: 2026-08-01

## 1. Estado

Consolidación completada con validación automatizada.

Resultado interno: candidato a `VERDE` para gate arquitectónico posterior.

Validación física: pendiente. No se abrió ninguna variante Android dentro de este paquete.

## 2. Rama y base

- Rama inicial: `audit/wp-12-post-implementation-gate`
- HEAD inicial: `abb5dd35e36c582d8c794145dc62c33d2dc019c4`
- Rama creada: `refactor/wp-12h-session-architecture`
- Commit funcional: `5b8ffab053f5682e3c9cbeca0fbb6cf64b399f0e`

## 3. IDs abordados

- `ARCH-001`: estado visual de sesión duplicado entre detalle y `BookReadingCenter`.
- `ARCH-002`: comunicación frágil mediante `ref` imperativa y sincronización manual.
- `TECH-001`: estilos obsoletos remanentes después de remover la barra fija antigua.
- `UI-005`: compensación inferior fija para el controlador compacto.

## 4. Patrón elegido

Se implementó un controlador compartido por hook:

- `src/hooks/useReadingSessionController.js`

La pantalla de detalle crea una única instancia del controlador y la comparte con:

- el resumen visual de la ficha;
- el controlador compacto inferior;
- `BookReadingCenter`.

## 5. Fuente de verdad persistente

La fuente de verdad persistente no cambió.

SQLite continúa siendo la autoridad de sesiones mediante las funciones existentes:

- `obtenerSesionesDeLibro`
- `obtenerSesionActiva`
- `iniciarSesionLectura`
- `pausarSesionLectura`
- `reanudarSesionLectura`
- `guardarSesionActiva`
- `guardarSesionActivaConDuracionCorregida`
- `completarSesionDespues`
- `descartarSesionActiva`

No se modificó esquema, migraciones, backup ni estadísticas.

## 6. Fuente de verdad visual

La fuente de verdad visual quedó centralizada en `useReadingSessionController`.

El hook concentra:

- sesión activa;
- sesiones históricas;
- cronómetro visible;
- estado pausado;
- estado ocupado;
- modal de cierre;
- página final;
- nota de sesión;
- duración corregida para recuperación;
- recarga segura después de acciones.

## 7. Instancias del controlador

Existe una instancia por pantalla de detalle.

`BookReadingCenter` ya no crea ni posee su propio estado operativo de sesión. Recibe `sessionController` como dependencia explícita.

## 8. API final del controlador

El controlador expone:

- estado: `sessions`, `active`, `elapsed`, `elapsedLabel`, `busy`, `closeVisible`, `isPaused`, `hasActiveSession`;
- campos de cierre: `finalPage`, `sessionNote`, `recoveryDuration`;
- setters controlados: `setFinalPage`, `setSessionNote`, `setRecoveryDuration`;
- acciones: `start`, `pause`, `resume`, `requestStop`, `saveActive`, `continueFromClose`, `completeLater`, `discardActive`, `closeStopDialog`;
- utilidades: `load`, `refresh`, `runAction`.

## 9. Comunicación imperativa eliminada

Se eliminó de la integración del detalle:

- `readingCenterRef`;
- `forwardRef`;
- `useImperativeHandle`;
- métodos imperativos `startSession`, `pauseSession`, `resumeSession`, `stopSession`, `getSessionState`.

## 10. Sincronización manual eliminada

Se eliminó:

- `onSessionStateChange`;
- `actualizarEstadoSesionLectura`;
- la copia local `readingSession` en `src/app/libro/[id].js`.

El detalle ya no espera callbacks del Centro para reconstruir su estado visual.

## 11. Flujo de inicio

Antes:

`ReadingActionPanel` llamaba una `ref` imperativa hacia `BookReadingCenter`.

Después:

`ReadingActionPanel` llama `sessionController.start()`, que ejecuta `iniciarSesionLectura` y recarga el controlador compartido.

## 12. Flujo de pausa

Antes:

El controlador compacto llamaba una `ref` imperativa.

Después:

El controlador compacto y el Centro llaman `sessionController.pause()`.

La escritura sigue ocurriendo en `pausarSesionLectura`.

## 13. Flujo de reanudación

Antes:

El detalle dependía de `readingCenterRef.current?.resumeSession()`.

Después:

El controlador compacto y el Centro llaman `sessionController.resume()`.

La escritura sigue ocurriendo en `reanudarSesionLectura`.

## 14. Flujo de detención

Antes:

El detalle llamaba `stopSession()` por `ref`.

Después:

El controlador compacto y el Centro llaman `sessionController.requestStop()`.

Si la sesión está activa, el controlador la pausa antes de abrir el cierre. Si ya está pausada, abre el cierre directamente.

## 15. Temporizadores

Antes:

El temporizador vivía dentro de `BookReadingCenter`.

Después:

El único `setInterval` operativo vive en `useReadingSessionController`.

El intervalo se activa únicamente con sesión activa no pausada y se limpia en desmontaje o cambio de dependencia.

## 16. Protección contra doble pulsación

El hook usa un bloqueo sincrónico con `busyRef.current`.

Esto evita que dos toques rápidos disparen dos operaciones transaccionales antes de que React renderice el estado `busy`.

## 17. Desmontaje y cambio de libro

El hook usa:

- `mountedRef`;
- `loadGenerationRef`;
- limpieza de efecto.

Las cargas asincrónicas tardías se ignoran si el componente se desmonta o si el libro vigente cambia antes de resolver.

## 18. Layout inferior

Se reemplazó la compensación fija por medición real:

- `CompactSessionController` expone `onLayout`;
- el detalle guarda `sessionDockHeight`;
- el padding inferior se calcula con `sessionDockHeight + Theme.spacing.lg`.

Esto elimina el valor fijo `128` como compensación principal del controlador activo.

## 19. Estilos obsoletos removidos

Se retiraron:

- `contentWithBottomAction`;
- `editContent`.

## 20. Archivos modificados

- `src/hooks/useReadingSessionController.js`
- `src/app/libro/[id].js`
- `src/components/BookReadingCenter.js`
- `__tests__/libro-edit.test.js`
- `__tests__/book-reading-center-lifecycle.test.js`

## 21. Pruebas dirigidas

Comando:

```bash
npm test -- --runInBand --runTestsByPath __tests__/libro-edit.test.js __tests__/book-reading-center-lifecycle.test.js __tests__/reading-sessions.test.js
```

Resultado:

- 3 suites aprobadas.
- 111 tests aprobados.

## 22. Suite completa

Comando:

```bash
npm test -- --runInBand
```

Resultado:

- 16 suites aprobadas.
- 277 tests aprobados.

## 23. Lint

Comando:

```bash
npx expo lint
```

Resultado: aprobado.

## 24. TypeScript

Comando:

```bash
npx tsc --noEmit
```

Resultado: aprobado.

Alcance observado: el `tsconfig.json` actual no cubre completamente los archivos `.js` modificados, por lo que esta validación confirma que no se rompió el proyecto TypeScript declarado, pero no equivale a tipado estático completo del refactor JavaScript.

## 25. `git diff --check`

Comando:

```bash
git diff --check
```

Resultado: aprobado.

Se observaron únicamente advertencias de normalización CRLF propias de Windows, sin errores de whitespace.

## 26. Export/bundle

No se ejecutó export ni bundle.

Motivo: no existe evidencia de que sea un paso habitual obligatorio para este flujo y el paquete no autorizó builds ni apertura de variantes Android.

## 27. SQLite

No se modificó:

- `src/database.js`;
- esquema;
- migraciones;
- `DATABASE_VERSION`;
- constraints;
- índices.

## 28. Backup

No se modificó:

- `BACKUP_VERSION`;
- exportación;
- importación;
- servicios de backup.

## 29. Estadísticas y scanner

No se modificó:

- Crónicas;
- estadísticas;
- scanner ISBN;
- proveedores bibliográficos.

## 30. Validaciones de arquitectura agregadas

Se agregó cobertura para confirmar que:

- no existe `readingCenterRef` en el detalle;
- no existe `readingSession` duplicado en el detalle;
- no existe `onSessionStateChange`;
- `BookReadingCenter` no usa `forwardRef`;
- `BookReadingCenter` no usa `useImperativeHandle`;
- `BookReadingCenter` recibe `sessionController`.

## 31. Validaciones de comportamiento preservadas

La suite mantiene cobertura sobre:

- recuperación de sesión activa;
- pausa;
- reanudación;
- detención;
- descarte;
- sesión manual;
- edición de sesión;
- persistencia de valoración;
- protección ante doble pulsación.

## 32. Riesgos remanentes

- Falta validación física posterior para confirmar sensaciones de layout real en dispositivo.
- El proyecto sigue teniendo archivos JavaScript fuera del alcance estricto de `tsconfig.json`.
- El comportamiento visual con teclados/tamaños de fuente extremos queda para gate físico o visual posterior.

## 33. Veredicto

WP-12H corrige la deuda arquitectónica detectada en WP-12G sin cambiar persistencia ni comportamiento funcional intencional.

La rama queda lista para `WP-12I — Gate arquitectónico breve posterior a la consolidación`.
