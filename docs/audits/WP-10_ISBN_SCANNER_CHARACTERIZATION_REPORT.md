# WP-10 — Caracterización física del escáner ISBN

Fecha: 2026-07-25  
Rama: `investigation/wp-10-isbn-scanner-characterization`

## Resultado general

Estado: investigación detenida por falta de condiciones técnicas.

SCANNER-001 no queda resuelto. No pudo reproducirse ni descartarse físicamente porque la variante Dev cargó el código actual desde Metro, pero quedó bloqueada antes de llegar al flujo Añadir → Escanear por un error fatal de inicialización SQLite en los datos locales instalados.

## Commits

- Commit base: `b5ad33413f499969d26317fa708f3e0c0c68c36d`
- Commit documental: este commit (`docs: caracterizar escáner ISBN en dispositivo`).
- No hubo commit funcional.

## Dispositivo

- Fabricante: INFINIX.
- Modelo: Infinix X6850.
- Android: 15.
- API level: 35.
- Serial ADB: registrado localmente durante la verificación, no incluido en este reporte para evitar identificadores innecesarios.

## Package Dev

- Package probado: `com.elpidioluna.mibiblioteca.dev`.
- `versionName`: `1.0.0`.
- `versionCode`: `1`.
- Cámara: permiso concedido para Dev según `dumpsys package`.

También se confirmó por consulta de solo lectura que existen paquetes instalados para:

- `com.elpidioluna.mibiblioteca`
- `com.elpidioluna.mibiblioteca.preview`
- `com.elpidioluna.mibiblioteca.dev`

Producción y Preview no fueron abiertos ni modificados.

## Evidencia de código actual

Se verificó que la prueba intentó ejecutar el código del HEAD actual mediante:

- rama inicial verificada: `fix/wp-09-prevent-double-book-save`;
- HEAD base verificado: `b5ad33413f499969d26317fa708f3e0c0c68c36d`;
- rama de investigación creada desde ese HEAD;
- Metro iniciado desde `E:\Proyectos\app_libro`;
- `APP_VARIANT=development`;
- `npm run start:dev`;
- `adb reverse tcp:8081 tcp:8081`;
- apertura dirigida del package `com.elpidioluna.mibiblioteca.dev`;
- URL de development client `exp+mi-biblioteca://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081`.

Evidencia observada en Metro:

- `Using src/app as the root directory for Expo Router.`
- `Android Bundled 10023ms node_modules\expo-router\entry.js (1364 modules)`
- stack JS apuntando a `src\database.js`.

Por lo tanto, Dev sí llegó a cargar el bundle actual desde Metro, pero falló al inicializar SQLite.

## Bloqueo técnico observado

Error registrado por Metro:

`Falló la inicialización de SQLite. [Error: La base contiene sesiones con identificadores inválidos. No se aplicó la migración del esquema.]`

Stack resumido:

- `asegurarSinFilas (src\database.js)`
- helpers async de Babel
- cola de timers React Native

La actividad visible fue:

- `com.elpidioluna.mibiblioteca.dev/.MainActivity`

La app quedó en pantalla de error de Dev y no permitió avanzar de forma segura a Añadir → Escanear.

## Motivo de detención

WP-10 prohíbe:

- limpiar datos;
- ejecutar `pm clear`;
- extraer o modificar la base privada;
- reinstalar Dev;
- construir otra app;
- usar datos reales de biblioteca;
- modificar código;
- agregar instrumentación temporal.

Como el bloqueo ocurre antes del flujo de scanner y resolverlo exigiría intervenir datos locales o código, la investigación física debe detenerse.

## Pruebas automáticas dirigidas

Comando ejecutado:

`npm test -- --runInBand __tests__/isbn-service.test.js __tests__/scanner-double-save.test.js`

Resultado:

- 2 suites aprobadas.
- 24 tests aprobados.

No se ejecutó suite completa porque WP-10 no modifica código.

## Matriz física

No ejecutada.

Cantidad de ISBN físicos usados: 0.

Cantidad total de lecturas: 0.

Motivo: no se pudo acceder al scanner físico sin intervenir la base local de Dev o modificar el código.

## ISBN impresos por caso

No disponibles. No se solicitó al usuario iniciar casos físicos porque la app no llegó a una pantalla operativa de scanner.

## Resultados detectados

No hubo lecturas físicas.

No se obtuvo:

- valor crudo de cámara;
- tipo de código devuelto;
- ISBN mostrado por formulario;
- consulta de proveedores;
- metadatos asociados.

## Checksums

No aplicable. No hubo valores detectados por cámara.

## Formulario mostrado

No se alcanzó el formulario de revisión del scanner.

## Metadatos y proveedores

No hubo consultas de proveedores durante WP-10.

No se verificó Google Books, Open Library ni Mercado Libre en prueba física.

## Coincidencia con libro físico

No determinable.

## Condiciones físicas

No evaluadas.

No se probaron:

- condición ideal;
- distancia;
- ángulo;
- iluminación;
- múltiples códigos visibles.

## Repetibilidad

No determinable. No hubo lecturas físicas.

## Logs relevantes resumidos

Logs relevantes:

- Metro inició correctamente.
- El bundle Android se compiló.
- La app Dev cargó el bundle.
- SQLite falló por datos locales incompatibles antes de navegar al scanner.

No se incorporan logs completos al repositorio.

## Capturas temporales

Se usaron capturas temporales fuera del repositorio para confirmar que:

- Dev mostraba una pantalla de error de carga inicialmente por timeout;
- luego Dev cargó el bundle actual y quedó en error de inicialización SQLite.

No se agregaron capturas, videos ni logs completos al repositorio.

## Clasificación por capa

No se puede clasificar SCANNER-001 en capas 1 a 6 porque no hubo lectura física.

La única capa con evidencia en WP-10 es una precondición externa al scanner:

- bloqueo previo por inicialización SQLite de datos locales Dev.

No hay evidencia para atribuir el problema a cámara, normalización, validación, proveedor, interfaz o confirmación de usuario.

## Estado final de SCANNER-001

Investigación detenida.

SCANNER-001 permanece abierto.

No reproducido ni descartado en WP-10.

## Libros guardados

0.

No se guardó ningún libro.

No se importaron backups.

No se modificaron datos reales.

## Variantes Android

- Dev fue abierta y utilizada únicamente para diagnóstico.
- Producción no fue abierta ni modificada.
- Preview no fue abierta ni modificada.
- No se ejecutó `pm clear`.
- No se desinstaló ningún paquete.
- No se instaló APK ni AAB.
- No se ejecutó build, Gradle, EAS ni Expo Doctor.

## Estado Git

Estado inicial verificado:

- rama base: `fix/wp-09-prevent-double-book-save`;
- HEAD base: `b5ad33413f499969d26317fa708f3e0c0c68c36d`;
- upstream: `origin/fix/wp-09-prevent-double-book-save`;
- árbol limpio;
- stashes intactos.

Rama creada:

- `investigation/wp-10-isbn-scanner-characterization`.

## Stashes

Stashes preservados intactos:

- `stash@{0}: On main: wip: bloque generado por Expo CLI en main`
- `stash@{1}: On fix/isbn-rate-limits: wip: experimento scanner ISBN pendiente`

## Limitaciones

- No se pudo acceder al scanner físico.
- No se pudo registrar valor crudo de cámara.
- No se pudo verificar si un ISBN impreso distinto aparece en la interfaz.
- No se pudo consultar proveedores desde una lectura física.
- No se pudo evaluar repetibilidad.
- No se pudo diferenciar SCANNER-001 por capas.
- La base local Dev contiene sesiones con identificadores inválidos y bloquea la inicialización.

## Riesgos

- SCANNER-001 permanece sin caracterización física.
- La base local Dev bloquea investigaciones que requieren abrir la app sin limpiar datos.
- Cualquier intento de continuar WP-10 exigiría una decisión explícita sobre cómo preparar una instancia Dev operativa sin perder datos reales.

## Propuesta de siguiente paquete

Crear un paquete separado de preparación segura de entorno Dev para investigación física, con una de estas estrategias explícitamente autorizadas:

1. usar una variante aislada o perfil temporal con package distinto y base vacía;
2. corregir/importar datos Dev inválidos mediante flujo seguro y reversible;
3. crear instrumentación mínima no productiva que registre el valor crudo de cámara sin tocar Producción ni Preview.

Ese paquete debe resolverse antes de repetir WP-10.

## Confirmaciones

- No se implementaron correcciones.
- No se modificó scanner.
- No se modificó ISBN service.
- No se modificó SQLite.
- No se modificó backup.
- No se modificó configuración Android.
- No se agregaron dependencias.
- No se usaron datos reales.
- No se guardaron libros.
- Producción y Preview permanecieron intactas.
