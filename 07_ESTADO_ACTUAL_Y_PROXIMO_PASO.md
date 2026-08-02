# Estado actual y próximo paso

## Estado actual

INT-DEV-001 quedó integrado y validado físicamente en Dev con resultado mixto.

Resultado implementado:

- ENV-DEV-001: recuperación controlada de UUID inválidos de sesiones sintéticas antiguas, aislada exclusivamente a Dev.
- WP-10D / SCANNER-001: validación visual asistida por OCR local del ISBN impreso.
- Expo SDK 54 alineado de `54.0.35` a `54.0.36`.

Commits funcionales:

- `60ab20a fix: recuperar UUID sintéticos inválidos solo en Dev`.
- `2cae2bc feat: validar ISBN impreso con OCR local`.
- `b03b6d3 fix: incluir implementacion Android del OCR local`.
- `5aef1c3 chore: alinear patch de Expo SDK 54`.

Validación automática integrada:

- `npx expo install --check`: aprobado.
- `npx expo-doctor`: 18/18 checks aprobados.
- `npm test -- --runInBand`: 19 suites y 310 tests aprobados.
- `npx expo lint`: aprobado.
- `npx tsc --noEmit`: aprobado.
- `git diff --check`: aprobado.
- Autolinking Android detecta `expo-isbn-ocr`.

Validación física WP-12J en Dev:

- Package validado: `com.elpidioluna.mibiblioteca.dev`.
- Dev abrió correctamente.
- Biblioteca cargó 23 libros sin error fatal de SQLite.
- No se generó ni instaló APK durante WP-12J.
- Producción, Preview y Scanner Test no fueron abiertas ni modificadas.
- Libro sintético `PRUEBA VISUAL WP-12J` creado, usado y eliminado por UI.
- Sesión de prueba creada, pausada, reanudada, detenida y descartada sin guardar tiempo falso.

Estado de IDs:

- `ENV-DEV-001`: resuelto y validado en Dev.
- `SCANNER-001`: implementado pero pendiente de ajustes; no cerrado.
- `UX-003`: resuelto funcionalmente; pendiente de ajuste visual de ubicación y jerarquía.
- `UI-005`: no cerrado; funcionalmente mejorado pero pendiente de ajuste visual.

Hallazgos físicos WP-12J:

- `Iniciar sesión de lectura` funciona, pero queda demasiado abajo y no aparece en el primer viewport del detalle.
- `Ver centro de lectura` se entiende correctamente como acción secundaria y solo hace scroll.
- El controlador activo/pausado funciona, pero el controlador activo sigue siendo alto, dominante y transparente.
- El controlador se superpone visualmente al contenido; se ven tarjetas y textos por detrás.
- El teclado se comportó de forma aceptable.
- En scanner, barcode leyó correctamente 3 de 4 libros.
- El caso crítico `Cómo ser un estoico` siguió detectando ISBN incorrectos.
- OCR local falló en los casos observados y no corrigió el ISBN impreso.
- No hubo búsqueda automática ni guardado sin autorización.
- La comparación barcode/OCR y la discrepancia no fueron claras para el usuario.
- `Corregir manualmente` queda casi debajo del menú inferior después de escanear.

Variantes protegidas:

| Variante | Package | Estado |
|---|---|---|
| Producción | `com.elpidioluna.mibiblioteca` | no abierta ni modificada |
| Dev | `com.elpidioluna.mibiblioteca.dev` | validada físicamente en WP-12J |
| Preview/Prueba | `com.elpidioluna.mibiblioteca.preview` | no abierta ni modificada |
| Scanner Test | `com.elpidioluna.mibiblioteca.scannertest` | no abierta ni modificada |

## Próximo paso recomendado

Crear un paquete único de ajuste visual/UX sobre `integration/dev-next`:

1. Subir o duplicar la acción `Iniciar sesión de lectura` para que sea visible antes.
2. Renombrar `Lectura activa` cuando no hay sesión a `Sesión de lectura` o equivalente.
3. Hacer opaco el controlador inferior.
4. Reducir altura del controlador y compactar estado/cronómetro.
5. Corregir la posición de botones del scanner posteriores al escaneo, especialmente `Corregir manualmente`.
6. Reforzar la comunicación de discrepancia barcode/OCR.
7. Evitar que `Buscar este ISBN` quede como acción dominante cuando OCR falla y el scanner detecta una lectura dudosa.

No actualizar Preview ni Producción hasta completar este ajuste y repetir validación física en Dev.
