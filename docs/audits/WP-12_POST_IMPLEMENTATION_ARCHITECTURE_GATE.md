# WP-12G — Verificación arquitectónica posterior a WP-12

Fecha: 2026-08-01

## 1. Estado

Auditoría completada.

Resultado: `AMARILLO`.

WP-12 funciona y las validaciones automatizadas pasan, pero introdujo una integración por `ref` imperativa y sincronización manual de estado visual entre `src/app/libro/[id].js` y `BookReadingCenter`. No se detectaron mutaciones persistentes duplicadas ni cronómetros paralelos, pero sí acoplamiento adicional y código viejo no usado.

## 2. Rama auditada

- Rama auditada: `fix/wp-12-book-detail-primary-action`
- SHA auditado: `2c279773aa6db3dc5e890006b40578519c12386a`
- Commits esperados encontrados:
  - `3ca2533 fix: alinear acción principal del detalle con las sesiones`
  - `2c27977 docs: registrar resultado de WP-12`

## 3. Rama de auditoría

- Rama creada: `audit/wp-12-post-implementation-gate`
- Base de creación: `2c279773aa6db3dc5e890006b40578519c12386a`

## 4. Diff funcional revisado

Comando revisado:

```bash
git diff c9b671d8796b9ff937251cb11edadfa438070156..2c279773aa6db3dc5e890006b40578519c12386a -- src/app/libro/[id].js
git diff c9b671d8796b9ff937251cb11edadfa438070156..2c279773aa6db3dc5e890006b40578519c12386a -- src/components/BookReadingCenter.js
git diff c9b671d8796b9ff937251cb11edadfa438070156..2c279773aa6db3dc5e890006b40578519c12386a -- __tests__/libro-edit.test.js
```

Resumen:

- `src/app/libro/[id].js`: 205 líneas modificadas.
- `src/components/BookReadingCenter.js`: 33 líneas modificadas.
- `__tests__/libro-edit.test.js`: 113 líneas modificadas.
- Total funcional: 316 inserciones y 35 eliminaciones.

Se eliminó:

- función `accionLecturaPrincipal(libro)`;
- render activo de la barra inferior antigua;
- semántica incorrecta `EMPEZAR LECTURA / CONTINUAR LEYENDO / REGISTRAR SESIÓN` para una acción que solo hacía scroll.

Se añadió:

- `ReadingActionPanel`;
- `CompactSessionController`;
- `readingSession` en el detalle;
- `readingCenterRef`;
- `onSessionStateChange`;
- `forwardRef`;
- `useImperativeHandle`;
- métodos imperativos `startSession`, `pauseSession`, `resumeSession`, `stopSession`, `getSessionState`;
- padding inferior dinámico con `safeAreaInsets.bottom`;
- pruebas nuevas sobre inicio, pausa, reanudación y compensación inferior.

## 5. Genealogía

Verificado:

- `c9b671d8796b9ff937251cb11edadfa438070156` es ancestro de `2c279773aa6db3dc5e890006b40578519c12386a`.
- `b043a4a feat: agregar valoración visible de libros` está contenido.
- `ccb3806 feat: mejorar ficha visual del libro` está contenido.
- `1448b2f fix: permitir pausar y reanudar sesiones de lectura` está contenido.
- WP-12 se creó directamente desde `c9b671d8796b9ff937251cb11edadfa438070156`.

Merge-base:

- `c9b671d8796b9ff937251cb11edadfa438070156`

## 6. Arquitectura actual

`src/app/libro/[id].js` es ahora:

- contenedor de ficha;
- dueño del layout premium;
- dueño del scroll;
- dueño del safe area;
- dueño de la presentación compacta de sesión;
- consumidor de una copia derivada del estado de sesión;
- emisor de comandos imperativos hacia `BookReadingCenter`.

`src/components/BookReadingCenter.js` sigue siendo:

- dueño del estado operativo de sesión;
- dueño del temporizador;
- dueño de las mutaciones SQLite de sesiones;
- dueño de los modales de cierre, descarte, edición y sesión manual;
- dueño del bloqueo contra doble pulsación.

WP-12 no duplicó persistencia, pero sí duplicó representación visual de estado.

## 7. Flujo de inicio

Recorrido de `Iniciar sesión de lectura`:

1. `ReadingActionPanel` renderiza el botón en `src/app/libro/[id].js`.
2. El botón ejecuta `onStart`.
3. `onStart` apunta a `iniciarSesionDesdeResumen`.
4. `iniciarSesionDesdeResumen` ejecuta `readingCenterRef.current?.startSession()`.
5. `startSession` viene de `useImperativeHandle` en `BookReadingCenter`.
6. `startSession` llama a `startReadingSession`.
7. `startReadingSession` ejecuta `locked(() => iniciarSesionLectura(book.uuid, Number(book.pagina_actual)))`.
8. `locked` usa `busyRef.current` y `busy` como bloqueo.
9. `iniciarSesionLectura` escribe en SQLite dentro de `withExclusiveTransactionAsync`.
10. `BookReadingCenter.load()` recarga sesión e historial.
11. `onSessionStateChange` sincroniza `readingSession` hacia el detalle.
12. El detalle muestra `CompactSessionController`.

Respuestas:

- API pública explícita: no; se usa una API imperativa expuesta por ref.
- Mecanismo usado: `forwardRef` + `useImperativeHandle`.
- Estabilidad: funcional, pero frágil como contrato arquitectónico no tipado ni documentado fuera del código.
- Invocación antes de montaje: el optional chaining evita crash, pero el toque no tendría efecto si la ref fuera `null`.
- Doble ejecución: protegida por `busyRef.current` dentro de `BookReadingCenter.locked`.
- Separación scroll/inicio: sí, están separados.
- Caminos de inicio:
  - detalle: `ReadingActionPanel` → ref → `startReadingSession`;
  - centro: botón interno `INICIAR SESIÓN` → `startReadingSession`.

Total: 2 caminos visuales, 1 función real de inicio.

## 8. Flujo de pausa

Control visual:

- `CompactSessionController` en `src/app/libro/[id].js`;
- botón interno del Centro en `BookReadingCenter`.

Handlers:

- detalle: `pausarSesionDesdeControl` → `readingCenterRef.current?.pauseSession()`;
- centro: `pauseActiveSession`.

Función real:

- `pauseActiveSession` en `BookReadingCenter`.

Persistencia:

- `pausarSesionLectura(book.uuid)` en `src/database.js`;
- transacción con `withExclusiveTransactionAsync`.

Pruebas:

- `__tests__/libro-edit.test.js`: controlador compacto pausa y muestra estado pausado.
- `__tests__/book-reading-center-lifecycle.test.js`: doble toque en pausar dispara una sola operación.
- `__tests__/reading-sessions.test.js`: reglas e integración SQLite de pausa.

Caminos de pausa:

- 2 caminos visuales;
- 1 handler real;
- 1 escritor SQLite.

## 9. Flujo de reanudación

Control visual:

- `CompactSessionController` en el detalle cuando `isPaused = true`;
- botón interno del Centro cuando `active.pausada_en` existe.

Handlers:

- detalle: `reanudarSesionDesdeControl` → `readingCenterRef.current?.resumeSession()`;
- centro: `resumeActiveSession`.

Función real:

- `resumeActiveSession` en `BookReadingCenter`.

Persistencia:

- `reanudarSesionLectura(book.uuid)` en `src/database.js`.

Pruebas:

- `__tests__/libro-edit.test.js`: reanuda sin crear otra sesión y conserva `id`.
- `__tests__/book-reading-center-lifecycle.test.js`: reanudar no llama a iniciar sesión.
- `__tests__/reading-sessions.test.js`: reanudar conserva UUID y no altera progreso.

Caminos de reanudación:

- 2 caminos visuales;
- 1 handler real;
- 1 escritor SQLite.

## 10. Flujo de detención

Control visual:

- `CompactSessionController` en el detalle;
- botón interno del Centro.

Handlers:

- detalle: `detenerSesionDesdeControl` → `readingCenterRef.current?.stopSession()`;
- centro: `openStopActiveSession`.

Función real:

- `openStopActiveSession` en `BookReadingCenter`.

Persistencia:

- si la sesión no está pausada, `pausarSesionLectura(book.uuid)` congela antes de abrir cierre;
- el guardado final ocurre después mediante `guardarSesionActiva` o `guardarSesionActivaConDuracionCorregida`.

Pruebas:

- `__tests__/libro-edit.test.js`: `Detener` abre el modal `Cerrar sesión`.
- `__tests__/book-reading-center-lifecycle.test.js`: controles separados de pausa y detención.
- `__tests__/reading-sessions.test.js`: cierre, rollback y duración.

Caminos de detención:

- 2 caminos visuales;
- 1 handler real;
- 1 flujo de cierre real.

## 11. Fuentes de verdad

Fuente persistente de verdad:

- SQLite, tabla `sesiones_lectura`;
- funciones en `src/database.js`:
  - `obtenerSesionActiva`;
  - `iniciarSesionLectura`;
  - `pausarSesionLectura`;
  - `reanudarSesionLectura`;
  - `guardarSesionActiva`;
  - `guardarSesionActivaConDuracionCorregida`;
  - `descartarSesionActiva`.

Fuente visual operativa de verdad:

- `BookReadingCenter`;
- estados:
  - `active`;
  - `elapsed`;
  - `busy`.

Estado derivado/copias:

- `sessionState` en `BookReadingCenter`;
- `readingSession` en `src/app/libro/[id].js`.

Sincronización manual:

- `onSessionStateChange?.(sessionState)` desde `BookReadingCenter`;
- `actualizarEstadoSesionLectura` en el detalle.

## 12. Temporizadores

Temporizador real de sesión:

- `BookReadingCenter.js`, líneas verificadas: `setInterval` dentro de `useEffect` cuando hay `active` y no hay `active.pausada_en`.

Temporizadores auxiliares:

- `useKeyboardAwareScroll.js` usa `setTimeout` para revelar inputs con teclado en Android.

No se detectó un segundo cronómetro de sesión en `src/app/libro/[id].js`.

## 13. Lectores y escritores

Lectores de sesión:

- `BookReadingCenter.load()` lee:
  - `obtenerSesionesDeLibro(bookUuid)`;
  - `obtenerSesionActiva(bookUuid)`.

Escritores de sesión:

- `BookReadingCenter` invoca funciones de `src/database.js`.
- `src/app/libro/[id].js` no escribe sesiones directamente.

Escritores SQLite en el detalle:

- el detalle sí escribe datos del libro, etiquetas y portadas mediante funciones existentes, pero no escribe sesiones.

## 14. API entre detalle y Centro

Props:

- `book`: detalle → Centro; datos del libro.
- `onReload`: detalle → Centro; callback para recargar ficha.
- `onSessionStateChange`: Centro → detalle; transporta datos visuales de sesión.

Refs/métodos:

- `readingCenterRef`: detalle → Centro.
- `getSessionState`: expuesto, sin uso actual confirmado.
- `startSession`: comando.
- `pauseSession`: comando.
- `resumeSession`: comando.
- `stopSession`: comando.

La API fue añadida en WP-12. No existía previamente.

## 15. Riesgo de desincronización

Riesgo confirmado como arquitectura, no como bug reproducido:

- `readingSession` en el detalle es una copia derivada del estado interno de `BookReadingCenter`.
- Si `onSessionStateChange` no se ejecuta, se retrasa o falla por un cambio futuro, el controlador compacto puede mostrar un estado obsoleto.
- Si `BookReadingCenter` no está montado, las acciones por ref no hacen nada por optional chaining.

Mitigación actual:

- `BookReadingCenter` está montado en el mismo árbol cuando se muestra el detalle en modo lectura.
- La recarga `load()` reconstruye estado desde SQLite al montar.
- Solo existe un temporizador real.
- Las mutaciones pasan por `locked`.

## 16. Responsabilidades por componente

### `src/app/libro/[id].js`

Responsabilidades actuales:

- presentación general del detalle;
- modo lectura/edición;
- navegación;
- scroll;
- safe area;
- keyboard aware scroll;
- edición de libro;
- etiquetas;
- portadas;
- render del resumen de progreso;
- render del panel de acción de lectura;
- render del controlador compacto;
- copia derivada del estado visual de sesión;
- emisión de comandos de sesión por ref.

La función `LibroDetalleScreen` concentra demasiadas responsabilidades.

### `src/components/BookReadingCenter.js`

Responsabilidades actuales:

- presentación del centro de lectura;
- historial;
- métricas;
- temporizador;
- modales;
- validación de sesión;
- persistencia;
- bloqueo contra doble toque;
- API imperativa para el detalle.

El componente también está pesado, pero sigue siendo el dueño correcto del flujo de sesión.

## 17. Estado del código anterior

El render activo de la barra inferior anterior fue eliminado.

No se encontró:

- `accionLecturaPrincipal`;
- `bottomActionBar`;
- `bottomPrimaryAction`;
- `bottomPrimaryText`;
- `EMPEZAR LECTURA`;
- `CONTINUAR LEYENDO`;
- `REGISTRAR SESIÓN`;
- label activo `Ir al centro de lectura:`.

Código anterior restante:

- `styles.contentWithBottomAction`;
- `styles.editContent`.

Ambos quedan definidos en `src/app/libro/[id].js`, pero no tienen consumidores confirmados. Es deuda menor de limpieza.

## 18. Safe area y padding

WP-12 usa:

- `useSafeAreaInsets`;
- `safeAreaInsets.bottom`;
- `paddingInferiorContenido`.

Comportamiento:

- sin sesión activa: `Theme.spacing.xxxl`;
- con sesión activa: `128 + safeAreaInsets.bottom`;
- en edición: `164`;
- Android suma `keyboardHeight`.

Riesgos visuales pendientes:

- `128` es un número fijo y puede quedarse corto con fuentes muy grandes o traducciones largas.
- `sessionDock` no mide su altura real.
- La prueba verifica `140` con mock de safe area `12`, pero no valida layouts reales de Android.

## 19. Matriz de pruebas

| Caso | Archivo | Cobertura | Clasificación |
| --- | --- | --- | --- |
| La acción vieja no aparece | `__tests__/libro-edit.test.js` | Verifica ausencia del label viejo | Prueba de componente |
| Acción nueva visible solo en lectura | `__tests__/libro-edit.test.js` | Verifica presencia/ausencia por modo | Prueba de componente |
| Ver centro no inicia sesión | `__tests__/libro-edit.test.js` | Verifica que no haya sesión activa | Integración con SQLite mock/in-memory |
| Iniciar desde progreso crea sesión | `__tests__/libro-edit.test.js` | Verifica `database.obtenerSesionActiva()` | Integración real detalle ↔ Centro |
| Controlador activo pausa | `__tests__/libro-edit.test.js` | Verifica `pausada_en` en DB | Integración real detalle ↔ Centro |
| Controlador pausado reanuda | `__tests__/libro-edit.test.js` | Verifica mismo `id` y `pausada_en: null` | Integración real detalle ↔ Centro |
| Detener abre cierre | `__tests__/libro-edit.test.js` | Verifica modal `Cerrar sesión` | Integración UI |
| Padding inferior | `__tests__/libro-edit.test.js` | Verifica estilos calculados con mock | Prueba con mocks |
| Doble toque pausar | `__tests__/book-reading-center-lifecycle.test.js` | Verifica una sola operación | Prueba de componente |
| Pausa/reanudación persistente | `__tests__/reading-sessions.test.js` | Verifica reglas SQLite | Integración de datos |

## 20. Pruebas de integración reales

Sí existe integración real detalle ↔ `BookReadingCenter` para:

- inicio desde botón nuevo hasta creación de sesión;
- pausa desde controlador compacto hasta `pausada_en` persistido;
- reanudación desde controlador compacto conservando la misma sesión;
- apertura del modal de cierre desde controlador compacto.

No existe cobertura suficiente para:

- doble toque desde `ReadingActionPanel` específicamente;
- doble toque desde `CompactSessionController` específicamente;
- actualización progresiva del tiempo en el controlador compacto;
- cambio de libro con sesión activa;
- desmontaje del detalle mientras el callback de estado está en tránsito;
- medición real de altura del controlador en dispositivo.

## 21. Problemas confirmados

### WP12G-P1 — Estilos antiguos sin uso

- Severidad: baja.
- Archivo: `src/app/libro/[id].js`.
- Símbolos: `styles.contentWithBottomAction`, `styles.editContent`.
- Evidencia: existen en el StyleSheet y no tienen consumidores por `rg`.
- Impacto: deuda de limpieza, bajo riesgo funcional.
- Relación con WP-12: restos del diseño anterior.
- Acción mínima: eliminarlos en un micro-paquete de limpieza.
- Bloquea WP-12A: no.

## 22. Riesgos

### WP12G-R1 — API imperativa no tipada entre detalle y Centro

- Severidad: media.
- Archivo: `src/app/libro/[id].js`, `src/components/BookReadingCenter.js`.
- Símbolos: `readingCenterRef`, `useImperativeHandle`, `startSession`, `pauseSession`, `resumeSession`, `stopSession`.
- Evidencia: el detalle ejecuta comandos internos del Centro mediante ref.
- Impacto: contrato frágil si el Centro cambia internamente.
- Relación con WP-12: introducido por WP-12.
- Acción mínima: extraer hook/controlador de sesión compartido o formalizar API con un objeto de acciones explícito.
- Bloquea WP-12A: sí, si el objetivo de WP-12A es validar una arquitectura estable; no bloquea una prueba exploratoria manual.

### WP12G-R2 — Estado visual duplicado

- Severidad: media.
- Archivo: `src/app/libro/[id].js`, `src/components/BookReadingCenter.js`.
- Símbolos: `readingSession`, `sessionState`, `onSessionStateChange`.
- Evidencia: el Centro mantiene `active/elapsed/busy` y el detalle mantiene una copia derivada.
- Impacto: posible desincronización visual.
- Relación con WP-12: introducido por WP-12.
- Acción mínima: extraer estado de sesión a un hook compartido o mover el controlador compacto dentro del Centro.
- Bloquea WP-12A: recomendable bloquear hasta consolidar si se quiere evitar validar una solución acoplada.

### WP12G-R3 — Padding con altura estimada

- Severidad: media-baja.
- Archivo: `src/app/libro/[id].js`.
- Símbolo: `paddingInferiorContenido`.
- Evidencia: usa `128 + safeAreaInsets.bottom`, no altura medida del controlador.
- Impacto: con fuente grande o pantallas pequeñas podría tapar contenido.
- Relación con WP-12: introducido por WP-12.
- Acción mínima: medir altura del dock con `onLayout` o ubicarlo como parte del flujo visual.
- Bloquea WP-12A: no bloquea si se valida manualmente; sí debe observarse.

## 23. Mejoras

### WP12G-M1 — Extraer un controlador/hook de sesión

- Severidad: mejora arquitectónica.
- Archivos: `BookReadingCenter.js`, `src/app/libro/[id].js`.
- Acción mínima: crear un hook único `useBookReadingSession(book, onReload)` que concentre `active`, `elapsed`, `busy` y acciones.
- Impacto: elimina copia manual y reduce necesidad de `ref`.

### WP12G-M2 — Separar presentación del Centro de lectura

- Severidad: mejora de mantenibilidad.
- Archivo: `BookReadingCenter.js`.
- Acción mínima: separar métricas, historial, sesión activa y modales en componentes pequeños.

### WP12G-M3 — Medir el controlador compacto

- Severidad: mejora visual.
- Archivo: `src/app/libro/[id].js`.
- Acción mínima: calcular padding inferior a partir del `onLayout` real del dock.

## 24. Funciones futuras

No corresponden a WP-12G, pero quedan fuera del alcance:

- validación visual en dispositivo;
- animación de transición del dock;
- soporte específico para orientación landscape;
- medición con fuentes de accesibilidad aumentadas.

## 25. Resultado de pruebas

Pruebas dirigidas:

```bash
npm test -- --runInBand --runTestsByPath __tests__/libro-edit.test.js __tests__/book-reading-center-lifecycle.test.js __tests__/reading-sessions.test.js
```

Resultado:

- 3 suites aprobadas.
- 109 tests aprobados.

Suite completa:

```bash
npm test -- --runInBand
```

Resultado:

- 16 suites aprobadas.
- 275 tests aprobados.

## 26. Resultado de lint

Comando:

```bash
npx expo lint
```

Resultado:

- aprobado.
- Sin salida de errores.

## 27. Alcance real del typecheck

Comando:

```bash
npx tsc --noEmit
```

Resultado:

- aprobado.

Alcance real:

- `tsconfig.json` incluye `**/*.ts`, `**/*.tsx`, `.expo/types/**/*.ts` y `expo-env.d.ts`.
- Los archivos principales de WP-12 son `.js`, por lo que este typecheck no valida directamente `src/app/libro/[id].js` ni `src/components/BookReadingCenter.js`.

## 28. Resultado de `git diff --check`

Comando:

```bash
git diff --check
```

Resultado:

- aprobado.

## 29. Veredicto

`AMARILLO`.

## 30. Justificación

WP-12 resolvió el problema funcional principal:

- el inicio real de sesión ya no está disfrazado como scroll;
- no hay mutaciones duplicadas;
- no hay cronómetros paralelos;
- la persistencia sigue concentrada en SQLite y `BookReadingCenter`;
- las pruebas ejercitan rutas reales desde el detalle hasta SQLite.

Pero la solución no es arquitectónicamente limpia todavía:

- el detalle mantiene una copia derivada de `active`, `busy`, `elapsed` e `isPaused`;
- el detalle dispara acciones por `ref` imperativa;
- el contrato entre detalle y Centro no está formalizado;
- quedaron dos estilos viejos sin uso;
- el padding inferior usa una altura fija aproximada.

No es rojo porque no hay evidencia de corrupción, duplicación persistente, segundo cronómetro o caminos de escritura paralelos. No es verde porque la solución aumenta acoplamiento y sincronización manual.

## 31. Condiciones para ejecutar WP-12A

Recomendación: no ejecutar WP-12A como validación final todavía.

Condición mínima previa:

- consolidar la comunicación detalle ↔ Centro para eliminar o reducir la ref imperativa;
- evitar que `readingSession` sea una copia manual obsoletable;
- limpiar estilos viejos;
- mantener las pruebas actuales verdes.

Si se decide avanzar igual, WP-12A debería declararse explícitamente como prueba exploratoria visual, no como validación final de arquitectura.

## 32. Próximo paquete recomendado

WP-12H — Consolidación de arquitectura del detalle de libro y Centro de lectura.

Alcance mínimo:

- extraer una API/hook compartido de sesión o mover el controlador compacto al dominio del Centro;
- eliminar `readingSession` como copia manual si es posible;
- eliminar `contentWithBottomAction` y `editContent`;
- medir o encapsular mejor el espacio inferior del controlador;
- agregar prueba de doble toque desde el botón nuevo;
- agregar prueba de actualización del tiempo visible en el controlador compacto.

## Seguridad de ejecución

No se modificó:

- código productivo;
- pruebas;
- configuración;
- backlog maestro;
- decisiones de producto;
- estado actual;
- SQLite;
- datos;
- variantes Android.

No se usó:

- ADB;
- builds;
- instalación de aplicaciones;
- `git clean`;
- reset destructivo;
- merge;
- rebase;
- cherry-pick;
- stashes.
