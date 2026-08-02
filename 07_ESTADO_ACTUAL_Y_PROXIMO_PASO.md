# Estado actual y próximo paso

## Estado actual

INT-DEV-001 está en ejecución sobre `integration/dev-next`.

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

Estado de IDs:

- `ENV-DEV-001`: implementado y probado automáticamente; pendiente de comprobar arranque real de Dev.
- `SCANNER-001`: OCR implementado; pendiente de validación física.
- `UX-003`: implementado, pendiente de validación física.
- `UI-005`: implementado/consolidado, pendiente de validación física.

Variantes protegidas:

| Variante | Package | Estado |
|---|---|---|
| Producción | `com.elpidioluna.mibiblioteca` | no abierta ni modificada |
| Dev | `com.elpidioluna.mibiblioteca.dev` | pendiente de APK integrada y comprobación de arranque |
| Preview/Prueba | `com.elpidioluna.mibiblioteca.preview` | no abierta ni modificada |
| Scanner Test | `com.elpidioluna.mibiblioteca.scannertest` | no abierta ni modificada |

## Próximo paso recomendado

Completar FASE C de INT-DEV-001:

1. Generar una única APK Dev desde un worktree temporal limpio.
2. Verificar package `com.elpidioluna.mibiblioteca.dev`, versionado y firma.
3. Instalar únicamente Dev con `adb install -r`.
4. Abrir exclusivamente Dev y confirmar que SQLite inicializa.
5. Solicitar validación manual del usuario para WP-12 y OCR físico.

No actualizar Preview ni Producción hasta completar una validación física exitosa en Dev.
