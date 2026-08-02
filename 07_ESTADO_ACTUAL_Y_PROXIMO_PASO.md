# Estado actual y próximo paso

## Estado actual

WP-12A1 fue completado.

Resultado:

- APK Dev generada y verificada.
- APK no instalada.
- Clasificación: `APTO PARA WP-12A2`.

Rama:

- `build/wp-12a1-dev-artifact`

SHA fuente:

- `148e165c0080a454c68914d9f25c6be452830aa8`

Artefacto:

- Ruta: `E:\Temp\wp-12a1-dev-build\artifacts\mi-biblioteca-dev-wp12a1-148e165.apk`
- SHA-256: `667A978372C3114DE54B5A890CFEEFD02AD1AA9FA466EEFD9048C7AF70473A5B`
- Package: `com.elpidioluna.mibiblioteca.dev`
- Nombre visible: `Mi Biblioteca Dev`
- versionCode: `1`
- versionName: `1.0.0`
- minSdkVersion: `24`
- targetSdkVersion: `36`
- Firma SHA-256: `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`

Validaciones:

- Suite completa: 16 suites y 277 tests aprobados.
- Lint: aprobado.
- TypeScript: `npx tsc --noEmit` aprobado; los archivos `.js` no quedan completamente cubiertos por el alcance actual de `tsconfig.json`.
- `git diff --check`: aprobado.
- `apksigner verify`: aprobado.

Compatibilidad con Dev instalada:

- Package instalado: `com.elpidioluna.mibiblioteca.dev`
- versionCode instalado: `1`
- versionName instalado: `1.0.0`
- Firma instalada: `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`
- Resultado: package y firma compatibles; no es downgrade.

Seguridad:

- No se instaló el APK.
- No se abrió ninguna variante.
- No se accedió a SQLite, preferencias ni portadas.
- No se ejecutó `pm clear`.
- No se desinstaló ninguna app.
- Producción, Preview y Scanner Test permanecen bloqueadas.
- El APK está fuera del repositorio y no fue añadido a Git.

## Variantes

| Variante | Nombre visible | Package | Estado |
|---|---|---|---|
| Producción | `Mi Biblioteca` | `com.elpidioluna.mibiblioteca` | bloqueada |
| Dev | `Mi Biblioteca Dev` | `com.elpidioluna.mibiblioteca.dev` | único destino posible de WP-12A2 |
| Preview/Prueba | `Mi Biblioteca Prueba` | `com.elpidioluna.mibiblioteca.preview` | bloqueada |
| Scanner Test | `Mi Biblioteca Scanner Test` | `com.elpidioluna.mibiblioteca.scannertest` | bloqueada |

## Próximo paso

WP-12A2 — Instalación controlada exclusivamente de Dev.

Comando candidato, solo con autorización explícita:

```bash
adb install -r "E:\Temp\wp-12a1-dev-build\artifacts\mi-biblioteca-dev-wp12a1-148e165.apk"
```

Condiciones:

- no usar `-d`;
- no desinstalar;
- no ejecutar `pm clear`;
- no abrir ni modificar Producción, Preview o Scanner Test;
- validar en Dev la ficha premium, valoración, acción principal, controlador compacto, pausa, reanudación, detención, teclado y contenido largo.

No marcar todavía `UX-003` ni `UI-005` como validados físicamente.
