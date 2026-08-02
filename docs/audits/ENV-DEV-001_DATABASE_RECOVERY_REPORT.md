# ENV-DEV-001 - Recuperación controlada de UUID sintéticos inválidos en Dev

Fecha: 2026-08-02

## Identificación

- Paquete maestro: INT-DEV-001 - Consolidación de Dev, recuperación segura de su base y validación OCR del ISBN.
- Fase: A.
- ID incluido: ENV-DEV-001.
- Rama integrada: `integration/dev-next`.
- SHA base: `7d9dbb726e7477b6c8ebc5a56d51f0e593a5986c`.
- Commit funcional: `60ab20a fix: recuperar UUID sintéticos inválidos solo en Dev`.

## Causa del bloqueo

La inicialización de Mi Biblioteca Dev quedaba detenida durante la migración estricta a esquema v8 porque la base sintética instalada contenía sesiones antiguas en `sesiones_lectura` con UUID no aptos para las restricciones vigentes.

La validación bloqueante ocurre en `validarDatosParaEsquemaV8(db)`, dentro de `src/database.js`, antes de reconstruir tablas con restricciones más estrictas.

Tipos de identificadores inválidos cubiertos:

- `uuid IS NULL`.
- `trim(uuid) = ''`.
- UUID duplicados en más de una sesión.

## Recuperación aplicada

Se creó `src/services/developmentDatabaseRecovery.js`.

La recuperación:

- se ejecuta exclusivamente cuando `extra.appVariant === "development"`;
- ocurre antes de `validarDatosParaEsquemaV8(db)`;
- corre dentro de la transacción exclusiva de migración existente;
- asigna UUID nuevos solo a sesiones con UUID nulo, vacío o duplicado;
- conserva el UUID de la primera fila de cada grupo duplicado, ordenada por `id`;
- es idempotente;
- permite rollback completo si falla antes de avanzar `PRAGMA user_version`.

Campos modificados:

- únicamente `sesiones_lectura.uuid`.

Campos no modificados:

- `id`;
- `libro_uuid`;
- `fecha`;
- `hora_inicio`;
- `hora_fin`;
- `duracion_segundos`;
- `pausa_acumulada_segundos`;
- `estado`;
- `origen`;
- `paginas_leidas`;
- `nota`;
- libros, progreso, fechas, estadísticas, portadas y etiquetas.

## Aislamiento por variante

La recuperación no se aplica en:

- Producción;
- Preview;
- Scanner Test.

En esas variantes, una base con UUID de sesiones inválidos continúa fallando de forma segura y transaccional.

## Privacidad

Los logs de recuperación pueden informar únicamente:

- cantidad de UUID nulos;
- cantidad de UUID vacíos;
- cantidad de grupos duplicados;
- cantidad de filas reparadas.

No se registran títulos, autores, notas, UUID completos, páginas, tiempos de lectura, rutas privadas ni contenido de usuario.

## Pruebas ejecutadas

Pruebas dirigidas antes de continuar a OCR:

```text
npx jest __tests__/database.test.js --runInBand
npx jest __tests__/reading-sessions.test.js --runInBand
```

Resultado:

- `database.test.js`: 36 tests aprobados.
- `reading-sessions.test.js`: 79 tests aprobados.

Suite completa posterior:

```text
npm test -- --runInBand
```

Resultado posterior a la integración:

- 19 suites aprobadas.
- 310 tests aprobados.

## Estado

Implementado y probado automáticamente.

Pendiente:

- comprobar arranque real de Mi Biblioteca Dev con la base instalada;
- confirmar cantidad real de UUID reparados en dispositivo sin exponer datos personales.

