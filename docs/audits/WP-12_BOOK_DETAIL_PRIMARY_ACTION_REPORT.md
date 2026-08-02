# WP-12 — Acción principal y jerarquía visual del detalle del libro

Fecha: 2026-08-01

## Estado

Implementado con validación automatizada. Pendiente de validación visual y funcional en dispositivo.

## IDs

- `UX-003` — La acción principal fija del detalle prometía iniciar o continuar lectura, pero solo desplazaba hacia el centro de lectura.
- `UI-005` — La barra fija inferior dominaba visualmente la ficha y podía tapar contenido.

Estado documental:

- `UX-003`: implementado en WP-12; pendiente de validación física.
- `UI-005`: implementado en WP-12; pendiente de validación física.

## Rama y base

- Rama inicial: `fix/wp-11-session-pause-resume`.
- Commit base: `c9b671d8796b9ff937251cb11edadfa438070156`.
- Rama de trabajo: `fix/wp-12-book-detail-primary-action`.
- Commit funcional: `3ca2533 fix: alinear acción principal del detalle con las sesiones`.

La línea preserva:

- WP-01 a WP-10C.
- FEATURE-002 — valoración visible de libros.
- UI-001 — ficha premium del libro.
- WP-11 — pausa y reanudación de sesiones.

## Diagnóstico previo

La barra fija inferior estaba en `src/app/libro/[id].js` y mostraba textos como `EMPEZAR LECTURA`, `CONTINUAR LEYENDO` o `REGISTRAR SESIÓN`.

El problema era semántico y visual:

- la acción no iniciaba ni continuaba una sesión;
- solo hacía scroll al centro de lectura;
- el texto generaba una promesa incorrecta;
- la barra ocupaba un espacio visual dominante en la parte inferior;
- podía competir con el contenido de la ficha y con el teclado.

La acción real de sesión ya existía en `src/components/BookReadingCenter.js`.

## Cambios funcionales

Archivos modificados:

- `src/app/libro/[id].js`
- `src/components/BookReadingCenter.js`
- `__tests__/libro-edit.test.js`

Cambios principales:

- Se eliminó la barra fija inferior antigua.
- Se separó la acción real de iniciar sesión de la navegación por scroll.
- En estado sin sesión activa, el bloque de `Progreso` muestra:
  - `Iniciar sesión de lectura`;
  - `Ver centro de lectura`.
- `Iniciar sesión de lectura` ejecuta el flujo real existente del centro de lectura.
- `Ver centro de lectura` queda como navegación secundaria sin mutar datos.
- Con sesión activa o pausada aparece un controlador compacto inferior.
- El controlador compacto reutiliza las acciones reales de WP-11:
  - pausar;
  - reanudar;
  - detener.
- El contenido agrega compensación inferior dinámica para no quedar tapado por el controlador.
- Se respeta `safe area` inferior.

## Comportamiento final por estado

Sin sesión activa:

- No hay barra fija dominante.
- El usuario ve una acción primaria contextual dentro de `Progreso`.
- `Iniciar sesión de lectura` crea una sesión real.
- `Ver centro de lectura` solo desplaza hacia el módulo completo.

Sesión activa:

- Aparece un controlador compacto inferior.
- Muestra estado `Sesión en curso`.
- Muestra el tiempo efectivo.
- Permite `Pausar`.
- Permite `Detener`.

Sesión pausada:

- Aparece el mismo controlador compacto.
- Muestra estado `Sesión pausada`.
- Muestra el tiempo congelado.
- Permite `Reanudar`.
- Permite `Detener`.

Modo edición:

- No muestra la acción primaria de lectura.
- No duplica acciones de sesión.
- Mantiene foco en edición de datos del libro.

## Preservación de WP-11

WP-12 no recreó la lógica de sesiones.

`BookReadingCenter` sigue siendo la fuente de verdad para:

- sesión activa;
- sesión pausada;
- cronómetro;
- bloqueo contra doble pulsación;
- cierre de sesión;
- recarga posterior.

`src/app/libro/[id].js` consume esa lógica mediante una referencia controlada y callbacks de estado.

## Accesibilidad

Se agregaron acciones con:

- `accessibilityRole="button"`;
- etiquetas explícitas;
- hints descriptivos;
- estados `disabled` y `selected` donde corresponde;
- áreas táctiles mínimas de 44 px.

## Validación automatizada

Pruebas dirigidas:

- `npm test -- --runInBand --runTestsByPath __tests__/libro-edit.test.js __tests__/book-reading-center-lifecycle.test.js`
  - Resultado: 2 suites aprobadas, 30 tests aprobados.

Suite completa:

- `npm test -- --runInBand`
  - Resultado: 16 suites aprobadas, 275 tests aprobados.

Lint:

- `npx expo lint`
  - Resultado: aprobado.

Whitespace:

- `git diff --check`
  - Resultado: aprobado, con avisos informativos de CRLF en Windows antes del commit funcional.

## Alcance no modificado

No se modificó:

- esquema SQLite;
- migraciones;
- backup;
- `DATABASE_VERSION`;
- `BACKUP_VERSION`;
- versionCode;
- Producción;
- Dev;
- Preview;
- Scanner Test;
- scanner ISBN;
- estadísticas de Crónicas;
- persistencia de sesiones.

No se generó ni instaló ningún APK.

## Riesgos pendientes

- Validación visual real en Android: pendiente.
- Validación de que el controlador compacto no tape contenido en pantallas pequeñas: pendiente.
- Validación de interacción manual con sesión activa, pausada y cierre: pendiente.

## Próximo paso

WP-12A — Compilación e instalación de Dev para validación funcional y visual en dispositivo.

Alcance preliminar:

- construir e instalar la variante de validación que corresponda;
- confirmar visualmente la ficha premium con WP-12;
- probar inicio, pausa, reanudación y detención desde el nuevo controlador;
- confirmar que la valoración de FEATURE-002 sigue funcionando;
- confirmar que no hay regresiones en datos existentes.
