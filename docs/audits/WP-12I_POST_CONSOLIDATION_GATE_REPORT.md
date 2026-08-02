# WP-12I — Gate arquitectónico breve posterior a la consolidación

Fecha: 2026-08-01

## 1. Estado

Auditoría técnica completada.

Veredicto: `VERDE — WP-12A autorizado`.

La autorización alcanza únicamente a preparar un build e instalación controlada de Dev en un paquete posterior. WP-12I no generó APK, no instaló variantes y no usó ADB.

## 2. Rama inicial y SHA auditado

- Rama inicial: `refactor/wp-12h-session-architecture`
- SHA auditado: `c5a702e75238c969fb62b60df3bf81ee3a296f5f`
- Commits esperados encontrados:
  - `5b8ffab refactor: unificar control de sesiones en detalle y centro`
  - `c5a702e docs: registrar consolidación arquitectónica de WP-12H`

## 3. Rama de auditoría

- Rama creada: `audit/wp-12i-post-consolidation-gate`
- Base de creación: `c5a702e75238c969fb62b60df3bf81ee3a296f5f`

## 4. Alcance

Se revisó exclusivamente código, pruebas, configuración versionada y documentación. No se implementaron funciones, no se modificó código productivo y no se interactuó con aplicaciones instaladas.

## 5. Limitaciones

- No se validó sensación táctil real.
- No se validó comportamiento visual en dispositivo.
- No se validó fontScale real.
- No se validó teclado físico ni teclado Android real.
- No se generó ni instaló ningún APK.
- `npx tsc --noEmit` no cubre completamente los archivos `.js` con el `tsconfig.json` actual.

## 6. Genealogía

Confirmado:

- `abb5dd35e36c582d8c794145dc62c33d2dc019c4` es el merge-base entre WP-12G y WP-12H.
- El HEAD auditado contiene FEATURE-002.
- El HEAD auditado contiene UI-001.
- El HEAD auditado contiene WP-11.
- El HEAD auditado contiene WP-12.
- El HEAD auditado contiene la auditoría posterior a WP-12.
- El HEAD auditado contiene WP-12H completo.

## 7. Diff de WP-12H revisado

Diff revisado:

```bash
git diff abb5dd35e36c582d8c794145dc62c33d2dc019c4..c5a702e75238c969fb62b60df3bf81ee3a296f5f -- src/hooks/useReadingSessionController.js
git diff abb5dd35e36c582d8c794145dc62c33d2dc019c4..c5a702e75238c969fb62b60df3bf81ee3a296f5f -- "src/app/libro/[id].js"
git diff abb5dd35e36c582d8c794145dc62c33d2dc019c4..c5a702e75238c969fb62b60df3bf81ee3a296f5f -- src/components/BookReadingCenter.js
git diff abb5dd35e36c582d8c794145dc62c33d2dc019c4..c5a702e75238c969fb62b60df3bf81ee3a296f5f -- __tests__
```

Resumen:

- `src/hooks/useReadingSessionController.js`: creado.
- `src/app/libro/[id].js`: deja de controlar sesiones por ref y consume el hook compartido.
- `src/components/BookReadingCenter.js`: deja de ser `forwardRef` y recibe `sessionController`.
- `__tests__/libro-edit.test.js`: agrega cobertura de arquitectura compartida, doble toque y altura medida.
- `__tests__/book-reading-center-lifecycle.test.js`: monta el Centro con el hook compartido.
- Total funcional revisado: 383 inserciones y 290 eliminaciones.

## 8. Instancias del controlador

Búsqueda:

```bash
rg -n "useReadingSessionController" src __tests__
```

Resultado:

- Imports productivos del hook completo: 1, en `src/app/libro/[id].js`.
- Invocaciones productivas: 1, en `src/app/libro/[id].js`.
- Imports productivos parciales: `BookReadingCenter` importa solo `formatSessionTimer`, no invoca el hook.
- Invocaciones en tests: 1 harness de prueba en `__tests__/book-reading-center-lifecycle.test.js`.

Conclusión: existe una sola instancia efectiva por pantalla de detalle y libro.

## 9. Fuente persistente de verdad

Fuente persistente:

- Tabla: `sesiones_lectura`.
- Archivo: `src/database.js`.
- Lecturas:
  - `obtenerSesionesDeLibro`
  - `obtenerSesionActiva`
- Escrituras de sesión activa:
  - `iniciarSesionLectura`
  - `pausarSesionLectura`
  - `reanudarSesionLectura`
  - `guardarSesionActiva`
  - `guardarSesionActivaConDuracionCorregida`
  - `completarSesionDespues`
  - `descartarSesionActiva`
- Escrituras de historial/manuales preservadas:
  - `agregarSesionManual`
  - `editarSesionLectura`
  - `eliminarSesionLectura`

No se creó una segunda capa persistente.

## 10. Fuente visual de verdad

Fuente visual por pantalla:

- `src/hooks/useReadingSessionController.js`.

Estados visuales mantenidos:

- `sessions`
- `active`
- `elapsed`
- `busy`
- `closeVisible`
- `finalPage`
- `sessionNote`
- `recoveryDuration`

Estados derivados:

- `elapsedLabel`
- `isPaused`
- `hasActiveSession`

Conclusión: detalle y Centro leen la misma fuente visual. No hay copia local sincronizada en el detalle.

## 11. API detalle ↔ Centro

Contrato actual:

```jsx
<BookReadingCenter book={libro} sessionController={sessionController} />
```

El Centro consume una dependencia explícita. No expone métodos imperativos al padre.

## 12. Refs y callbacks anteriores

Búsqueda:

```bash
rg -n "readingCenterRef|forwardRef|useImperativeHandle|onSessionStateChange" src __tests__
```

Resultado:

- En `src`: sin coincidencias.
- En `__tests__`: solo aparecen dentro de un test que verifica explícitamente su ausencia.

Conclusión:

- `readingCenterRef`: eliminado.
- `forwardRef`: eliminado.
- `useImperativeHandle`: eliminado.
- `onSessionStateChange`: eliminado.

## 13. Estado duplicado

Búsqueda:

```bash
rg -n "readingSession|setReadingSession" src/app src/components src/hooks
```

Resultado:

- No existe estado local duplicado `readingSession`.
- Las coincidencias restantes son importaciones legítimas de `readingSessionService`.

## 14. Temporizadores

Búsqueda:

```bash
rg -n "setInterval|clearInterval|setTimeout|clearTimeout" src/hooks src/components "src/app/libro"
```

Resultado:

- Cronómetro de sesión:
  - `src/hooks/useReadingSessionController.js`
  - `setInterval` en el hook compartido.
  - `clearInterval` en cleanup del efecto.
- Timeouts auxiliares:
  - `src/hooks/useKeyboardAwareScroll.js`
  - Usados para reposicionar inputs ante teclado.
  - No son cronómetro de sesión.

Conclusión: existe un solo intervalo real de sesión.

## 15. Comandos compartidos

Comandos del controlador:

| Acción | Consumidores visuales | Función real | Escritura |
|---|---|---|---|
| Iniciar | `ReadingActionPanel`, Centro | `start` | `iniciarSesionLectura` |
| Pausar | `CompactSessionController`, Centro | `pause` | `pausarSesionLectura` |
| Reanudar | `CompactSessionController`, Centro | `resume` | `reanudarSesionLectura` |
| Solicitar detención | `CompactSessionController`, Centro | `requestStop` | pausa si corresponde y abre cierre |
| Cancelar cierre | Modal del Centro | `closeStopDialog` | sin escritura |
| Seguir leyendo | Modal del Centro | `continueFromClose` | `reanudarSesionLectura` si estaba pausada |
| Completar después | Modal del Centro | `completeLater` | `completarSesionDespues` |
| Guardar cierre | Modal del Centro | `saveActive` | `guardarSesionActiva` o `guardarSesionActivaConDuracionCorregida` |
| Descartar | Modal del Centro | `discardActive` | `descartarSesionActiva` |

Conteo:

- Caminos visuales de inicio: 2.
- Funciones reales de inicio: 1.
- Caminos visuales de pausa: 2.
- Funciones reales de pausa: 1.
- Caminos visuales de reanudación: 2.
- Funciones reales de reanudación: 1.
- Caminos visuales de detención: 2.
- Flujo real de detención: 1.

## 16. Escritores SQLite

El detalle no escribe sesiones directamente.

`BookReadingCenter` conserva operaciones de historial/manuales, pero usa `sessionController.runAction` para compartir bloqueo, recarga y sincronización visual.

Las mutaciones de sesión activa quedan centralizadas en el hook compartido y delegan en `src/database.js`.

## 17. Protección de concurrencia

`useReadingSessionController` usa `busyRef.current` en `runAction`.

Confirmado:

- El lock se toma antes de la operación asíncrona.
- No depende de esperar un render de React.
- Se libera en `finally`.
- Se libera ante error.
- Evita doble inicio inmediato.
- Evita doble pausa inmediata.
- Evita guardar o descartar dos veces.
- Pausa/detención y reanudación/detención comparten el mismo lock.

Observación menor: las validaciones locales de duración inválida en `saveActive` ocurren antes de adquirir el lock, porque no ejecutan operación asíncrona ni escritura. No se considera defecto.

## 18. Ciclo de vida

El hook usa:

- `mountedRef`
- `loadGenerationRef`
- cleanup de desmontaje

La carga verifica:

- componente montado;
- generación de carga vigente;
- UUID de libro solicitado.

Pruebas existentes cubren:

- desmontaje antes de resolver carga;
- error tardío después de desmontaje;
- dos cargas superpuestas;
- error obsoleto después de carga vigente exitosa;
- desmontar y remontar sin compartir vigencia entre instancias.

## 19. Cambio de libro

Confirmado por código y pruebas:

- Una respuesta obsoleta no sobrescribe la carga vigente.
- El intervalo anterior se limpia cuando cambia `active`.
- La recarga se ata al `bookUuid`.
- Las pruebas cambian de `book-a` a `book-b` y confirman que gana la última carga.

Riesgo no bloqueante: no hay una prueba dedicada al modal de cierre abierto durante un cambio de libro. El flujo normal de navegación del detalle reduce la probabilidad, pero queda como observación para el gate físico o una prueba futura si se detecta comportamiento raro.

## 20. Respuestas asíncronas antiguas

Confirmado:

- `loadGenerationRef` invalida respuestas anteriores.
- El cleanup incrementa la generación.
- Las promesas antiguas se ignoran si ya no son vigentes.

## 21. Altura medida

Búsqueda:

```bash
rg -n "128|paddingBottom|safeArea|insets.bottom|onLayout|contentWithBottomAction|editContent" "src/app/libro/[id].js" src/components src/hooks
```

Resultado:

- `CompactSessionController` recibe `onLayout`.
- El detalle guarda `sessionDockHeight`.
- El padding inferior activo usa `sessionDockHeight + Theme.spacing.lg`.
- Sin sesión activa usa `Theme.spacing.xxxl`.
- El valor `128` restante corresponde a ancho de portada, no a compensación inferior.
- No existen `contentWithBottomAction` ni `editContent`.

## 22. Safe area

El inset inferior se aplica dentro de `CompactSessionController`:

- `paddingBottom: Theme.spacing.md + safeBottom`.

El contenido usa la altura medida total del controlador ya renderizado.

Conclusión: el safe area no se suma manualmente dos veces en el padding del contenido.

## 23. Restos obsoletos

No se encontraron restos funcionales activos de la barra inferior anterior:

- sin `contentWithBottomAction`;
- sin `editContent`;
- sin `readingCenterRef`;
- sin API imperativa;
- sin callback de sincronización visual.

## 24. Matriz de pruebas

| Comportamiento | Archivo | Test | Cobertura |
|---|---|---|---|
| Inicio desde detalle | `__tests__/libro-edit.test.js` | `iniciar sesion desde progreso usa el flujo real del Centro de lectura` | integración de pantalla con DB mockeada |
| Doble toque inicio | `__tests__/libro-edit.test.js` | `doble toque en iniciar sesion usa el bloqueo sincrónico...` | integración con SQLite de test |
| Pausa desde compacto | `__tests__/libro-edit.test.js` | `con sesion activa el controlador compacto pausa y abre el cierre` | integración de pantalla |
| Reanudación desde compacto | `__tests__/libro-edit.test.js` | `con sesion pausada el controlador compacto reanuda...` | integración de pantalla |
| Padding medido | `__tests__/libro-edit.test.js` | `la compensacion inferior depende de la sesion activa` | prueba de layout mockeado |
| Arquitectura sin ref | `__tests__/libro-edit.test.js` | `la arquitectura compartida no conserva ref imperativa...` | guard estructural |
| Desmontaje | `__tests__/book-reading-center-lifecycle.test.js` | `ignora una carga resuelta después del desmontaje...` | componente con hook y mocks |
| Carga superpuesta | `__tests__/book-reading-center-lifecycle.test.js` | `la última carga vigente gana...` | componente con hook y mocks |
| Error obsoleto | `__tests__/book-reading-center-lifecycle.test.js` | `un error obsoleto no tapa...` | componente con hook y mocks |
| Pausa congela | `__tests__/book-reading-center-lifecycle.test.js` | `pausar solo congela el cronómetro...` | componente con hook y mocks |
| Reanudación pausada | `__tests__/book-reading-center-lifecycle.test.js` | `una sesión pausada muestra reanudar...` | componente con hook y mocks |
| Doble pausa | `__tests__/book-reading-center-lifecycle.test.js` | `doble toque en pausar...` | componente con hook y mocks |
| Persistencia SQLite | `__tests__/reading-sessions.test.js` | suite de sesiones | integración de DB de test |
| Variantes | `__tests__/app-config.test.js` | suite app-config | configuración versionada |

## 25. Resultado de pruebas dirigidas

Comando:

```bash
npm test -- --runInBand --runTestsByPath __tests__/libro-edit.test.js __tests__/book-reading-center-lifecycle.test.js __tests__/reading-sessions.test.js __tests__/app-config.test.js
```

Resultado:

- 4 suites aprobadas.
- 118 tests aprobados.

## 26. Resultado de suite completa

Comando:

```bash
npm test -- --runInBand
```

Resultado:

- 16 suites aprobadas.
- 277 tests aprobados.

## 27. Resultado de lint

Comando:

```bash
npx expo lint
```

Resultado: aprobado.

## 28. Resultado de typecheck y alcance

Comando:

```bash
npx tsc --noEmit
```

Resultado: aprobado.

Alcance: no valida completamente los `.js` modificados con la configuración actual.

## 29. Resultado de `git diff --check`

Comando:

```bash
git diff --check
```

Resultado: aprobado.

## 30. Inventario de variantes

| Variante | Nombre visible | Perfil | Package | Propósito | Estado WP-12H | Autorización |
|---|---|---|---|---|---|---|
| Producción | `Mi Biblioteca` | `production` | `com.elpidioluna.mibiblioteca` | datos originales | intacta | no autorizada |
| Dev | `Mi Biblioteca Dev` | `development` | `com.elpidioluna.mibiblioteca.dev` | datos sintéticos/desarrollo | candidata | autorizada solo para WP-12A |
| Preview/Prueba | `Mi Biblioteca Prueba` | `preview` | `com.elpidioluna.mibiblioteca.preview` | datos recientes de prueba | intacta | no autorizada para WP-12A |
| Scanner Test | `Mi Biblioteca Scanner Test` | `scannertest` | `com.elpidioluna.mibiblioteca.scannertest` | experimento aislado de scanner | fuera de alcance | no autorizada |

## 31. Estado de Scanner Test

Scanner Test existe como variante configurada en:

- `app.config.js`;
- `eas.json`;
- `package.json`;
- ramas históricas de WP-10.

El directorio `android/` versionado actualmente contiene `applicationId 'com.elpidioluna.mibiblioteca.scannertest'`, por lo que no debe reutilizarse a ciegas para un build Dev. El próximo paquete debe documentar explícitamente variante, package y método de generación.

## 32. Regla de identificación de APK

El término "APK nativa" no identifica una variante.

Toda APK futura debe documentarse con:

- variante;
- package;
- perfil;
- rama;
- SHA;
- versionCode;
- firma;
- archivo;
- destino autorizado.

## 33. Problemas confirmados

No se confirmaron problemas arquitectónicos bloqueantes en WP-12H.

## 34. Riesgos

`WP12I-RISK-001` — Build local podría reutilizar el `android/` de Scanner Test.

- Severidad: media operativa.
- Evidencia: `android/app/build.gradle` contiene `applicationId 'com.elpidioluna.mibiblioteca.scannertest'`.
- Impacto: un build local ingenuo podría generar una variante equivocada.
- Relación con WP-12A: debe controlarse antes de compilar Dev.
- Acción mínima: usar configuración de variante Dev explícita y verificar package antes de instalar.
- Bloquea WP-12A: no, si WP-12A incluye checkpoint de package antes de instalar.

`WP12I-RISK-002` — Validación física pendiente.

- Severidad: baja/media.
- Evidencia: WP-12H solo hizo validación automatizada.
- Impacto: layout real, fontScale y teclado deben observarse en dispositivo.
- Acción mínima: validar en Dev.
- Bloquea WP-12A: no; WP-12A existe justamente para esa validación.

## 35. Mejoras

`WP12I-IMPROVEMENT-001` — Agregar una prueba futura para modal de cierre durante cambio de libro.

- Severidad: baja.
- Evidencia: existen pruebas de cambio de carga y desmontaje, pero no una prueba específica de modal abierto durante cambio de `bookUuid`.
- Impacto: mejora defensiva de cobertura.
- Bloquea WP-12A: no.

`WP12I-IMPROVEMENT-002` — Ampliar cobertura TypeScript a JavaScript o migrar gradualmente archivos críticos.

- Severidad: baja.
- Evidencia: `npx tsc --noEmit` pasa, pero `tsconfig.json` no cubre completamente `.js`.
- Impacto: mayor seguridad estática futura.
- Bloquea WP-12A: no.

## 36. Pendientes físicos

- Confirmar visualmente la ficha en Dev.
- Confirmar que el controlador compacto no tapa contenido real.
- Confirmar safe area en teléfono real.
- Confirmar teclado real con inputs del detalle.
- Confirmar fontScale/tamaños de texto.
- Confirmar inicio, pausa, reanudación, detención y descarte en Dev.

## 37. Justificación del veredicto

WP-12H eliminó los riesgos arquitectónicos de WP-12G:

- una sola instancia productiva del controlador;
- una sola fuente visual;
- un solo cronómetro de sesión;
- sin refs imperativas;
- sin callback manual de sincronización;
- sin copia local duplicada;
- acciones compartidas por hook;
- detalle sin escrituras directas de sesión;
- `busyRef` compartido;
- desmontaje y respuestas antiguas protegidos;
- padding basado en altura real;
- safe area sin doble suma manual;
- pruebas críticas presentes;
- suite completa, lint, typecheck y diff-check aprobados;
- genealogía correcta.

## 38. Autorización de WP-12A

WP-12A queda autorizado únicamente como:

`WP-12A — Build e instalación controlada exclusivamente en Dev`

Condiciones:

- no instalar Preview;
- no instalar Producción;
- no instalar Scanner Test;
- verificar package `com.elpidioluna.mibiblioteca.dev` antes de instalar;
- no reutilizar el `android/` de Scanner Test sin regeneración o aislamiento explícito;
- no avanzar sin checkpoint humano previo a instalación.

## 39. Próximo paso

WP-12A — Build e instalación controlada exclusivamente en Dev para validación funcional y visual en dispositivo.
