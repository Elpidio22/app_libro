function loadSubject() {
  jest.resetModules();
  const sqlite = require('expo-sqlite');
  const fileSystem = require('expo-file-system');
  const documentPicker = require('expo-document-picker');
  sqlite.__reset();
  fileSystem.__reset();
  documentPicker.__reset();
  return {
    sqlite,
    fileSystem,
    documentPicker,
    database: require('../src/database'),
  };
}

async function snapshotEsquema(db) {
  return db.getAllAsync(`
    SELECT type, name, tbl_name, sql
    FROM sqlite_master
    WHERE name NOT LIKE 'sqlite_%'
    ORDER BY type, name
  `);
}

async function tablaExiste(db, nombre) {
  return Boolean(await db.getFirstAsync(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
    nombre
  ));
}

async function snapshotSemantico(db) {
  const tablas = await snapshotEsquema(db);
  const conteos = {};
  const filas = {};
  for (const tabla of ['mis_libros', 'lista_compras', 'etiquetas', 'libro_etiquetas', 'sesiones_lectura']) {
    if (await tablaExiste(db, tabla)) {
      conteos[tabla] = (await db.getFirstAsync(`SELECT COUNT(*) AS total FROM ${tabla}`)).total;
      filas[tabla] = await db.getAllAsync(`SELECT * FROM ${tabla} ORDER BY rowid`);
    }
  }
  const version = await db.getFirstAsync('PRAGMA user_version');
  return { version: version.user_version, tablas, conteos, filas };
}

async function expectIntegridad(db) {
  await expect(db.getFirstAsync('PRAGMA integrity_check')).resolves.toEqual({ integrity_check: 'ok' });
  await expect(db.getAllAsync('PRAGMA foreign_key_check')).resolves.toEqual([]);
}

async function crearFixtureHistorico(db, version) {
  if (version < 1) return;
  await db.execAsync(`
    CREATE TABLE mis_libros (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      isbn TEXT UNIQUE,
      titulo TEXT NOT NULL,
      autor TEXT,
      portada_url TEXT,
      paginas_totales INTEGER,
      pagina_actual INTEGER DEFAULT 0,
      estado TEXT DEFAULT 'quiero leer',
      calificacion INTEGER,
      notas TEXT,
      fecha_agregado DATETIME DEFAULT CURRENT_TIMESTAMP,
      fecha_fin DATE
    );
    CREATE TABLE lista_compras (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo TEXT NOT NULL,
      autor TEXT,
      prioridad TEXT NOT NULL DEFAULT 'media'
        CHECK (prioridad IN ('alta', 'media', 'baja')),
      precio_estimado REAL,
      fecha_agregado TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await db.runAsync(
    `INSERT INTO mis_libros
      (isbn, titulo, autor, paginas_totales, pagina_actual, estado, fecha_agregado, fecha_fin)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    '9780306406157', `Libro v${version}`, 'Autora', 120, 12, 'leyendo',
    '2026-01-01T00:00:00.000Z', null
  );
  await db.runAsync(
    `INSERT INTO lista_compras (titulo, autor, prioridad, precio_estimado, fecha_agregado)
     VALUES (?, ?, ?, ?, ?)`,
    `Deseo v${version}`, 'Autor deseo', 'media', 10.5, '2026-01-02T00:00:00.000Z'
  );

  if (version >= 2) {
    await db.execAsync(`
      ALTER TABLE mis_libros ADD COLUMN uuid TEXT;
      ALTER TABLE lista_compras ADD COLUMN uuid TEXT;
      UPDATE mis_libros SET uuid = 'book-historico-0001';
      UPDATE lista_compras SET uuid = 'wish-historico-0001';
      CREATE UNIQUE INDEX idx_mis_libros_uuid ON mis_libros(uuid);
      CREATE UNIQUE INDEX idx_lista_compras_uuid ON lista_compras(uuid);
      CREATE INDEX idx_mis_libros_estado ON mis_libros(estado);
      CREATE INDEX idx_mis_libros_fecha_fin ON mis_libros(fecha_fin);
    `);
  }

  if (version >= 3) {
    await db.execAsync(`
      CREATE TABLE etiquetas (
        uuid TEXT PRIMARY KEY,
        nombre TEXT NOT NULL COLLATE NOCASE UNIQUE,
        fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE libro_etiquetas (
        libro_uuid TEXT NOT NULL,
        etiqueta_uuid TEXT NOT NULL,
        PRIMARY KEY (libro_uuid, etiqueta_uuid),
        FOREIGN KEY (libro_uuid) REFERENCES mis_libros(uuid) ON DELETE CASCADE,
        FOREIGN KEY (etiqueta_uuid) REFERENCES etiquetas(uuid) ON DELETE CASCADE
      );
      CREATE INDEX idx_libro_etiquetas_etiqueta ON libro_etiquetas(etiqueta_uuid);
      CREATE VIRTUAL TABLE mis_libros_fts USING fts5(
        titulo,
        autor,
        content='mis_libros',
        content_rowid='id',
        tokenize='unicode61 remove_diacritics 2'
      );
      CREATE TRIGGER mis_libros_fts_insert
      AFTER INSERT ON mis_libros BEGIN
        INSERT INTO mis_libros_fts(rowid, titulo, autor)
        VALUES (new.id, new.titulo, COALESCE(new.autor, ''));
      END;
      CREATE TRIGGER mis_libros_fts_delete
      AFTER DELETE ON mis_libros BEGIN
        INSERT INTO mis_libros_fts(mis_libros_fts, rowid, titulo, autor)
        VALUES ('delete', old.id, old.titulo, COALESCE(old.autor, ''));
      END;
      CREATE TRIGGER mis_libros_fts_update
      AFTER UPDATE OF titulo, autor ON mis_libros BEGIN
        INSERT INTO mis_libros_fts(mis_libros_fts, rowid, titulo, autor)
        VALUES ('delete', old.id, old.titulo, COALESCE(old.autor, ''));
        INSERT INTO mis_libros_fts(rowid, titulo, autor)
        VALUES (new.id, new.titulo, COALESCE(new.autor, ''));
      END;
      INSERT INTO etiquetas (uuid, nombre) VALUES ('tag-historico-0001', 'Historia');
      INSERT INTO libro_etiquetas (libro_uuid, etiqueta_uuid)
      VALUES ('book-historico-0001', 'tag-historico-0001');
      INSERT INTO mis_libros_fts(mis_libros_fts) VALUES ('rebuild');
    `);
  }

  if (version >= 4) {
    await db.execAsync(`
      CREATE TABLE sesiones_lectura (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        libro_uuid TEXT NOT NULL,
        fecha TEXT NOT NULL,
        hora_inicio TEXT NOT NULL,
        hora_fin TEXT,
        paginas_leidas INTEGER NOT NULL DEFAULT 0 CHECK (paginas_leidas >= 0),
        FOREIGN KEY (libro_uuid) REFERENCES mis_libros(uuid) ON DELETE CASCADE
      );
      CREATE INDEX idx_sesiones_fecha ON sesiones_lectura(fecha);
      CREATE INDEX idx_sesiones_libro ON sesiones_lectura(libro_uuid);
      CREATE UNIQUE INDEX idx_sesion_activa_por_libro
      ON sesiones_lectura(libro_uuid) WHERE hora_fin IS NULL;
      INSERT INTO sesiones_lectura (libro_uuid, fecha, hora_inicio, hora_fin, paginas_leidas)
      VALUES ('book-historico-0001', '2026-01-03', '2026-01-03T10:00:00.000Z', '2026-01-03T10:30:00.000Z', 10);
    `);
  }

  if (version >= 5) {
    await db.execAsync(`
      CREATE UNIQUE INDEX idx_sesiones_libro_hora_inicio
      ON sesiones_lectura(libro_uuid, hora_inicio);
    `);
  }

  if (version >= 6) {
    await db.execAsync(`
      ALTER TABLE sesiones_lectura ADD COLUMN pagina_inicio INTEGER NULL;
      ALTER TABLE sesiones_lectura ADD COLUMN pagina_fin INTEGER NULL;
      ALTER TABLE sesiones_lectura ADD COLUMN duracion_segundos INTEGER NULL;
      ALTER TABLE lista_compras ADD COLUMN estado TEXT NOT NULL DEFAULT 'activo';
      ALTER TABLE lista_compras ADD COLUMN fecha_resolucion TEXT NULL;
      ALTER TABLE lista_compras ADD COLUMN libro_uuid_adquirido TEXT NULL;
      UPDATE sesiones_lectura
      SET pagina_inicio = 12, pagina_fin = 22, duracion_segundos = 1800;
      CREATE INDEX idx_lista_compras_estado_fecha
      ON lista_compras(estado, fecha_agregado);
    `);
  }

  if (version >= 7) {
    await db.execAsync(`
      ALTER TABLE mis_libros ADD COLUMN fecha_inicio_lectura TEXT NULL;
      ALTER TABLE sesiones_lectura ADD COLUMN uuid TEXT NULL;
      ALTER TABLE sesiones_lectura ADD COLUMN estado TEXT NOT NULL DEFAULT 'completada';
      ALTER TABLE sesiones_lectura ADD COLUMN origen TEXT NOT NULL DEFAULT 'cronometro';
      ALTER TABLE sesiones_lectura ADD COLUMN nota TEXT NULL;
      ALTER TABLE sesiones_lectura ADD COLUMN duracion_acumulada_segundos INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE sesiones_lectura ADD COLUMN ultimo_inicio TEXT NULL;
      ALTER TABLE sesiones_lectura ADD COLUMN pausada_en TEXT NULL;
      ALTER TABLE sesiones_lectura ADD COLUMN fecha_creacion TEXT NULL;
      ALTER TABLE sesiones_lectura ADD COLUMN fecha_actualizacion TEXT NULL;
      ALTER TABLE sesiones_lectura ADD COLUMN editada INTEGER NOT NULL DEFAULT 0;
      UPDATE sesiones_lectura
      SET uuid = 'ses-historico-0001',
          estado = 'completada',
          origen = 'cronometro',
          duracion_acumulada_segundos = 1800,
          fecha_creacion = hora_inicio,
          fecha_actualizacion = hora_fin;
      CREATE UNIQUE INDEX idx_sesiones_uuid ON sesiones_lectura(uuid);
      CREATE UNIQUE INDEX idx_sesion_activa_global
      ON sesiones_lectura(estado) WHERE estado = 'activa';
      CREATE INDEX idx_sesiones_libro_estado_fecha
      ON sesiones_lectura(libro_uuid, estado, fecha DESC);
    `);
  }

  await db.execAsync(`PRAGMA user_version = ${version};`);
}

async function prepararFixtureV7ConSesionesInvalidas(db) {
  await crearFixtureHistorico(db, 7);
  await db.execAsync('DROP INDEX IF EXISTS idx_sesiones_uuid;');
  await db.execAsync(`
    INSERT INTO sesiones_lectura
      (libro_uuid, fecha, hora_inicio, hora_fin, paginas_leidas, pagina_inicio,
       pagina_fin, duracion_segundos, uuid, estado, origen, nota,
       duracion_acumulada_segundos, ultimo_inicio, pausada_en, fecha_creacion,
       fecha_actualizacion, editada)
    VALUES
      ('book-historico-0001', '2026-01-04', '2026-01-04T10:00:00.000Z', '2026-01-04T10:20:00.000Z', 4, 22, 26, 1200,
       'ses-empty-target0001', 'completada', 'manual', 'nota-preservada-2', 1200, NULL, NULL, '2026-01-04T10:00:00.000Z', '2026-01-04T10:20:00.000Z', 1),
      ('book-historico-0001', '2026-01-05', '2026-01-05T10:00:00.000Z', '2026-01-05T10:10:00.000Z', 2, 26, 28, 600,
       'ses-duplicada-000001', 'completada', 'manual', 'nota-preservada-3', 600, NULL, NULL, '2026-01-05T10:00:00.000Z', '2026-01-05T10:10:00.000Z', 1),
      ('book-historico-0001', '2026-01-06', '2026-01-06T10:00:00.000Z', '2026-01-06T10:12:00.000Z', 3, 28, 31, 720,
       'ses-duplicada-000001', 'completada', 'cronometro', 'nota-preservada-4', 720, NULL, NULL, '2026-01-06T10:00:00.000Z', '2026-01-06T10:12:00.000Z', 0),
      ('book-historico-0001', '2026-01-07', '2026-01-07T10:00:00.000Z', '2026-01-07T10:14:00.000Z', 5, 31, 36, 840,
       'ses-duplicada-000001', 'completada', 'cronometro', 'nota-preservada-5', 840, NULL, NULL, '2026-01-07T10:00:00.000Z', '2026-01-07T10:14:00.000Z', 0),
      ('book-historico-0001', '2026-01-08', '2026-01-08T10:00:00.000Z', '2026-01-08T10:16:00.000Z', 6, 36, 42, 960,
       'ses-valida-intacta001', 'completada', 'manual', 'nota-preservada-6', 960, NULL, NULL, '2026-01-08T10:00:00.000Z', '2026-01-08T10:16:00.000Z', 1);
    UPDATE sesiones_lectura SET uuid = NULL WHERE id = 1;
    UPDATE sesiones_lectura SET uuid = '' WHERE id = 2;
    PRAGMA user_version = 7;
  `);
}

describe('integridad de database.js', () => {
  test('inicializa una base limpia hasta versión 8 y repetir no cambia el estado', async () => {
    const { database } = loadSubject();

    const db = await database.inicializarBaseDeDatos();
    const primero = await snapshotSemantico(db);

    expect(primero.version).toBe(8);
    expect(primero.tablas.map((item) => item.name)).toEqual(expect.arrayContaining([
      'mis_libros', 'lista_compras', 'etiquetas', 'libro_etiquetas', 'mis_libros_fts', 'sesiones_lectura',
    ]));
    await expectIntegridad(db);
    await expect(database.buscarLibros({ texto: 'inexistente' })).resolves.toEqual([]);

    await database.inicializarBaseDeDatos();
    await expect(snapshotSemantico(db)).resolves.toEqual(primero);
  });

  test('migra fixtures históricos 1 a 7 hasta versión 8 conservando datos e integridad', async () => {
    for (const version of [1, 2, 3, 4, 5, 6, 7]) {
      jest.resetModules();
      const sqlite = require('expo-sqlite');
      sqlite.__reset();
      const dbHistorica = await sqlite.openDatabaseAsync('biblioteca.db');
      await crearFixtureHistorico(dbHistorica, version);
      const antes = await snapshotSemantico(dbHistorica);
      const database = require('../src/database');

      await database.inicializarBaseDeDatos();

      const despues = await snapshotSemantico(dbHistorica);
      expect(despues.version).toBe(8);
      expect(despues.filas.mis_libros[0]).toMatchObject({
        titulo: `Libro v${version}`,
        uuid: version >= 2 ? 'book-historico-0001' : expect.any(String),
        fecha_inicio_lectura: null,
      });
      expect(despues.filas.lista_compras[0]).toMatchObject({
        titulo: `Deseo v${version}`,
        estado: 'activo',
      });
      if (version >= 3) {
        expect(despues.filas.etiquetas).toEqual([expect.objectContaining({ uuid: 'tag-historico-0001' })]);
        expect(despues.filas.libro_etiquetas).toHaveLength(1);
      }
      if (version >= 4) {
        expect(despues.filas.sesiones_lectura[0]).toMatchObject({
          libro_uuid: 'book-historico-0001',
          uuid: version >= 7 ? 'ses-historico-0001' : expect.stringMatching(/^ses-/),
          estado: 'completada',
          origen: 'cronometro',
        });
      }
      expect(despues.tablas.length).toBeGreaterThanOrEqual(antes.tablas.length);
      await expectIntegridad(dbHistorica);
    }
  });

  test('rollback atómico conserva base vacía si falla una instalación limpia', async () => {
    const { database } = loadSubject();
    const db = await database.getDatabase();
    const antes = await snapshotSemantico(db);

    await expect(database.inicializarBaseDeDatos({
      onMigrationCheckpoint: async (name) => {
        if (name === 'after-v4') throw new Error('fallo simulado intermedio');
      },
    })).rejects.toThrow(/fallo simulado intermedio/i);

    await expect(snapshotSemantico(db)).resolves.toEqual(antes);
    await expect(database.inicializarBaseDeDatos()).resolves.toBe(db);
    const despues = await snapshotSemantico(db);
    expect(despues.version).toBe(8);
    expect(despues.tablas.map((item) => item.name)).toContain('mis_libros');
    await expectIntegridad(db);
  });

  test('rollback atómico conserva esquema y datos v5 si falla la migración final y permite segundo intento', async () => {
    jest.resetModules();
    const sqlite = require('expo-sqlite');
    sqlite.__reset();
    const dbV5 = await sqlite.openDatabaseAsync('biblioteca.db');
    await crearFixtureHistorico(dbV5, 5);
    const antes = await snapshotSemantico(dbV5);
    const database = require('../src/database');

    await expect(database.inicializarBaseDeDatos({
      onMigrationCheckpoint: async (name) => {
        if (name === 'after-v8') throw new Error('fallo simulado final');
      },
    })).rejects.toThrow(/fallo simulado final/i);

    await expect(snapshotSemantico(dbV5)).resolves.toEqual(antes);
    await database.inicializarBaseDeDatos();
    const despues = await snapshotSemantico(dbV5);
    expect(despues.version).toBe(8);
    expect(despues.filas.mis_libros[0].titulo).toBe('Libro v5');
    expect(despues.filas.sesiones_lectura[0]).toMatchObject({
      estado: 'completada',
      duracion_segundos: 1800,
    });
    await expectIntegridad(dbV5);
  });

  test('rollback conserva user_version y datos si falla antes de confirmar user_version final', async () => {
    jest.resetModules();
    const sqlite = require('expo-sqlite');
    sqlite.__reset();
    const dbV6 = await sqlite.openDatabaseAsync('biblioteca.db');
    await crearFixtureHistorico(dbV6, 6);
    const antes = await snapshotSemantico(dbV6);
    const database = require('../src/database');

    await expect(database.inicializarBaseDeDatos({
      onMigrationCheckpoint: async (name) => {
        if (name === 'before-user-version') throw new Error('fallo antes de user_version');
      },
    })).rejects.toThrow(/fallo antes de user_version/i);

    await expect(snapshotSemantico(dbV6)).resolves.toEqual(antes);
    const version = await dbV6.getFirstAsync('PRAGMA user_version');
    expect(version.user_version).toBe(6);
  });

  test('migra una base versión 5 sin inventar páginas históricas y deriva duraciones válidas', async () => {
    jest.resetModules();
    const sqlite = require('expo-sqlite');
    sqlite.__reset();
    const dbV5 = await sqlite.openDatabaseAsync('biblioteca.db');
    await dbV5.execAsync(`
      CREATE TABLE mis_libros (
        id INTEGER PRIMARY KEY AUTOINCREMENT, isbn TEXT UNIQUE, titulo TEXT NOT NULL,
        autor TEXT, portada_url TEXT, paginas_totales INTEGER, pagina_actual INTEGER DEFAULT 0,
        estado TEXT DEFAULT 'quiero leer', calificacion INTEGER, notas TEXT,
        fecha_agregado DATETIME DEFAULT CURRENT_TIMESTAMP, fecha_fin DATE, uuid TEXT UNIQUE
      );
      CREATE TABLE lista_compras (
        id INTEGER PRIMARY KEY AUTOINCREMENT, uuid TEXT UNIQUE, titulo TEXT NOT NULL,
        autor TEXT, prioridad TEXT, precio_estimado REAL, fecha_agregado TEXT
      );
      CREATE TABLE sesiones_lectura (
        id INTEGER PRIMARY KEY AUTOINCREMENT, libro_uuid TEXT NOT NULL, fecha TEXT NOT NULL,
        hora_inicio TEXT NOT NULL, hora_fin TEXT, paginas_leidas INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE etiquetas (
        uuid TEXT PRIMARY KEY,
        nombre TEXT NOT NULL COLLATE NOCASE UNIQUE,
        fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE libro_etiquetas (
        libro_uuid TEXT NOT NULL,
        etiqueta_uuid TEXT NOT NULL,
        PRIMARY KEY (libro_uuid, etiqueta_uuid),
        FOREIGN KEY (libro_uuid) REFERENCES mis_libros(uuid) ON DELETE CASCADE,
        FOREIGN KEY (etiqueta_uuid) REFERENCES etiquetas(uuid) ON DELETE CASCADE
      );
      INSERT INTO lista_compras (uuid, titulo, prioridad, fecha_agregado)
      VALUES ('wishlist-legacy-0001', 'Deseo histórico', 'media', '2026-01-01T00:00:00.000Z');
      INSERT INTO mis_libros (uuid, titulo, estado, pagina_actual)
      VALUES
        ('book-legacy-00001', 'Libro legado 1', 'leyendo', 0),
        ('book-legacy-00002', 'Libro legado 2', 'leyendo', 0),
        ('book-legacy-00003', 'Libro legado 3', 'leyendo', 0),
        ('book-legacy-open1', 'Libro legado 4', 'leyendo', 0),
        ('book-legacy-open2', 'Libro legado 5', 'leyendo', 0);
      INSERT INTO sesiones_lectura (libro_uuid, fecha, hora_inicio, hora_fin, paginas_leidas)
      VALUES
        ('book-legacy-00001', '2026-01-02', '2026-01-02T10:00:00.000Z', '2026-01-02T10:30:00.000Z', 20),
        ('book-legacy-00002', '2026-01-03', '2026-01-03T11:00:00.000Z', '2026-01-03T10:00:00.000Z', 15),
        ('book-legacy-00003', '2026-01-04', '2026-01-04T10:00:00.000Z', '2026-01-04T11:00:00.000Z', 0),
        ('book-legacy-open1', '2026-01-05', '2026-01-05T10:00:00.000Z', NULL, 0),
        ('book-legacy-open2', '2026-01-05', '2026-01-05T11:00:00.000Z', NULL, 0);
      PRAGMA user_version = 5;
    `);
    const database = require('../src/database');

    await database.inicializarBaseDeDatos();

    const version = await dbV5.getFirstAsync('PRAGMA user_version');
    const sesiones = await dbV5.getAllAsync('SELECT * FROM sesiones_lectura ORDER BY id');
    const deseo = await dbV5.getFirstAsync('SELECT * FROM lista_compras');
    expect(version.user_version).toBe(8);
    expect(sesiones[0]).toMatchObject({
      paginas_leidas: 20,
      pagina_inicio: null,
      pagina_fin: null,
      duracion_segundos: 1800,
      estado: 'completada',
      origen: 'cronometro',
      uuid: expect.stringMatching(/^ses-/),
    });
    expect(sesiones[1]).toMatchObject({
      paginas_leidas: 15,
      pagina_inicio: null,
      pagina_fin: null,
      duracion_segundos: null,
      estado: 'completada',
    });
    expect(sesiones[2]).toMatchObject({
      paginas_leidas: 0, pagina_fin: null, duracion_segundos: 3600, estado: 'pendiente',
    });
    expect(sesiones[3]).toMatchObject({
      paginas_leidas: 0, pagina_fin: null, duracion_segundos: 1, estado: 'pendiente',
    });
    expect(sesiones[4]).toMatchObject({
      paginas_leidas: 0, pagina_fin: null, estado: 'activa',
    });
    expect(deseo).toMatchObject({ estado: 'activo', fecha_resolucion: null, libro_uuid_adquirido: null });
  });

  test('aplica migraciones hasta user_version 8 y crea sesiones, etiquetas, FTS5 e índices', async () => {
    const { database, sqlite } = loadSubject();

    await database.inicializarBaseDeDatos();

    const state = sqlite.__getState();
    expect(sqlite.openDatabaseAsync).toHaveBeenCalledWith('biblioteca.db', {
      finalizeUnusedStatementsBeforeClosing: false,
    });
    expect(state.userVersion).toBe(8);
    expect([...state.tables]).toEqual(expect.arrayContaining([
      'mis_libros',
      'lista_compras',
      'etiquetas',
      'libro_etiquetas',
      'mis_libros_fts',
      'sesiones_lectura',
    ]));
    expect([...state.columns.mis_libros]).toEqual(expect.arrayContaining(['fecha_fin', 'fecha_inicio_lectura', 'uuid']));
    expect([...state.columns.lista_compras]).toContain('uuid');
    expect([...state.columns.lista_compras]).toEqual(expect.arrayContaining([
      'estado', 'fecha_resolucion', 'libro_uuid_adquirido',
    ]));
    const db = await database.getDatabase();
    const columnasSesion = await db.getAllAsync('PRAGMA table_info(sesiones_lectura)');
    expect(columnasSesion.map((column) => column.name)).toEqual(expect.arrayContaining([
      'pagina_inicio', 'pagina_fin', 'duracion_segundos',
    ]));
    expect([...state.indexes]).toEqual(expect.arrayContaining([
      'idx_mis_libros_uuid',
      'idx_lista_compras_uuid',
      'idx_mis_libros_estado',
      'idx_mis_libros_fecha_fin',
      'idx_libro_etiquetas_etiqueta',
      'idx_sesiones_fecha',
      'idx_sesiones_libro',
      'idx_sesion_activa_por_libro',
      'idx_sesiones_libro_hora_inicio',
      'idx_sesiones_uuid',
      'idx_sesion_activa_global',
      'idx_sesiones_libro_estado_fecha',
      'idx_lista_compras_estado_fecha',
    ]));
    expect([...state.triggers]).toEqual(expect.arrayContaining([
      'mis_libros_fts_insert',
      'mis_libros_fts_delete',
      'mis_libros_fts_update',
    ]));

    await database.inicializarBaseDeDatos();
    expect(sqlite.__getState().userVersion).toBe(8);
  });

  test('schema v8 blinda campos obligatorios con NOT NULL, CHECK y UNIQUE', async () => {
    const { database } = loadSubject();
    await database.inicializarBaseDeDatos();
    const db = await database.getDatabase();

    const libros = await db.getAllAsync('PRAGMA table_info(mis_libros)');
    const deseos = await db.getAllAsync('PRAGMA table_info(lista_compras)');
    const sesiones = await db.getAllAsync('PRAGMA table_info(sesiones_lectura)');
    const porNombre = (columnas) => Object.fromEntries(columnas.map((columna) => [columna.name, columna]));

    expect(porNombre(libros).uuid.notnull).toBe(1);
    expect(porNombre(libros).estado.notnull).toBe(1);
    expect(porNombre(libros).pagina_actual.notnull).toBe(1);
    expect(porNombre(deseos).uuid.notnull).toBe(1);
    expect(porNombre(deseos).estado.notnull).toBe(1);
    expect(porNombre(sesiones).uuid.notnull).toBe(1);
    expect(porNombre(sesiones).libro_uuid.notnull).toBe(1);
    expect(porNombre(sesiones).estado.notnull).toBe(1);
    expect(porNombre(sesiones).origen.notnull).toBe(1);

    const bookId = await database.insertarLibro({ titulo: 'Protegido', estado: 'leyendo', pagina_actual: 0 });
    const book = await database.obtenerLibroPorId(bookId);
    await expect(db.runAsync(
      `INSERT INTO mis_libros (uuid, titulo, estado, pagina_actual)
       VALUES (?, ?, ?, ?)`,
      book.uuid, 'Duplicado', 'leyendo', 0
    )).rejects.toThrow(/UNIQUE/i);
    await expect(db.runAsync(
      `INSERT INTO mis_libros (uuid, titulo, estado, pagina_actual)
       VALUES (?, ?, ?, ?)`,
      'book-invalid-state-0001', 'Estado invÃ¡lido', 'archivado', 0
    )).rejects.toThrow(/CHECK/i);
    await expect(db.runAsync(
      `INSERT INTO sesiones_lectura (uuid, libro_uuid, fecha, hora_inicio, paginas_leidas, estado, origen)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      'ses-invalid-state-0001', book.uuid, '2026-07-01', '2026-07-01T10:00:00.000Z',
      1, 'cerrada', 'manual'
    )).rejects.toThrow(/CHECK/i);
    await expect(db.runAsync(
      `INSERT INTO sesiones_lectura (uuid, libro_uuid, fecha, hora_inicio, paginas_leidas, estado, origen)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      'ses-orphan-00000001', 'book-missing-000001', '2026-07-01',
      '2026-07-01T10:00:00.000Z', 1, 'completada', 'manual'
    )).rejects.toThrow(/FOREIGN KEY/i);
  });

  test('migraciÃ³n v8 rechaza datos histÃ³ricos incompatibles sin subir user_version', async () => {
    jest.resetModules();
    const sqlite = require('expo-sqlite');
    sqlite.__reset();
    const dbV7 = await sqlite.openDatabaseAsync('biblioteca.db');
    await crearFixtureHistorico(dbV7, 7);
    await dbV7.runAsync("UPDATE sesiones_lectura SET estado = 'cerrada' WHERE id = 1");
    const antes = await snapshotSemantico(dbV7);
    const database = require('../src/database');

    await expect(database.inicializarBaseDeDatos()).rejects.toThrow(/sesiones.*estados inv/i);

    await expect(snapshotSemantico(dbV7)).resolves.toEqual(antes);
    const version = await dbV7.getFirstAsync('PRAGMA user_version');
    expect(version.user_version).toBe(7);
  });

  test('Dev repara UUID nulos, vacios y duplicados de sesiones antes de v8 sin tocar otros campos', async () => {
    jest.resetModules();
    const sqlite = require('expo-sqlite');
    sqlite.__reset();
    const dbV7 = await sqlite.openDatabaseAsync('biblioteca.db');
    await prepararFixtureV7ConSesionesInvalidas(dbV7);
    const antes = await dbV7.getAllAsync(`
      SELECT id, libro_uuid, fecha, hora_inicio, hora_fin, paginas_leidas, pagina_inicio,
             pagina_fin, duracion_segundos, estado, origen, nota, duracion_acumulada_segundos,
             ultimo_inicio, pausada_en, fecha_creacion, fecha_actualizacion, editada
      FROM sesiones_lectura ORDER BY id
    `);
    const generated = [
      'ses-dev-recovered-0001',
      'ses-dev-recovered-0002',
      'ses-dev-recovered-0003',
      'ses-dev-recovered-0004',
    ];
    const database = require('../src/database');

    await database.inicializarBaseDeDatos({
      appVariant: 'development',
      createSessionUUID: () => generated.shift(),
    });

    const version = await dbV7.getFirstAsync('PRAGMA user_version');
    const sesiones = await dbV7.getAllAsync('SELECT * FROM sesiones_lectura ORDER BY id');
    const camposSinUUID = sesiones.map((sesion) => ({
      id: sesion.id,
      libro_uuid: sesion.libro_uuid,
      fecha: sesion.fecha,
      hora_inicio: sesion.hora_inicio,
      hora_fin: sesion.hora_fin,
      paginas_leidas: sesion.paginas_leidas,
      pagina_inicio: sesion.pagina_inicio,
      pagina_fin: sesion.pagina_fin,
      duracion_segundos: sesion.duracion_segundos,
      estado: sesion.estado,
      origen: sesion.origen,
      nota: sesion.nota,
      duracion_acumulada_segundos: sesion.duracion_acumulada_segundos,
      ultimo_inicio: sesion.ultimo_inicio,
      pausada_en: sesion.pausada_en,
      fecha_creacion: sesion.fecha_creacion,
      fecha_actualizacion: sesion.fecha_actualizacion,
      editada: sesion.editada,
    }));

    expect(version.user_version).toBe(8);
    expect(camposSinUUID).toEqual(antes);
    expect(sesiones.map((sesion) => sesion.uuid)).toEqual([
      'ses-dev-recovered-0001',
      'ses-dev-recovered-0002',
      'ses-duplicada-000001',
      'ses-dev-recovered-0003',
      'ses-dev-recovered-0004',
      'ses-valida-intacta001',
    ]);
    expect(new Set(sesiones.map((sesion) => sesion.uuid)).size).toBe(sesiones.length);
    await expectIntegridad(dbV7);

    const snapshot = await snapshotSemantico(dbV7);
    await database.inicializarBaseDeDatos({ appVariant: 'development' });
    await expect(snapshotSemantico(dbV7)).resolves.toEqual(snapshot);
  });

  test.each(['production', 'preview', 'scannertest'])(
    '%s no repara UUID invalidos de sesiones y conserva el bloqueo seguro',
    async (appVariant) => {
      jest.resetModules();
      const sqlite = require('expo-sqlite');
      sqlite.__reset();
      const dbV7 = await sqlite.openDatabaseAsync('biblioteca.db');
      await prepararFixtureV7ConSesionesInvalidas(dbV7);
      const antes = await snapshotSemantico(dbV7);
      const database = require('../src/database');

      await expect(database.inicializarBaseDeDatos({ appVariant })).rejects.toThrow(/sesiones.*identificadores/i);

      await expect(snapshotSemantico(dbV7)).resolves.toEqual(antes);
      const version = await dbV7.getFirstAsync('PRAGMA user_version');
      expect(version.user_version).toBe(7);
    }
  );

  test('Dev hace rollback completo si falla despues de reparar UUID de sesiones', async () => {
    jest.resetModules();
    const sqlite = require('expo-sqlite');
    sqlite.__reset();
    const dbV7 = await sqlite.openDatabaseAsync('biblioteca.db');
    await prepararFixtureV7ConSesionesInvalidas(dbV7);
    const antes = await snapshotSemantico(dbV7);
    const database = require('../src/database');
    let recoverySequence = 0;

    await expect(database.inicializarBaseDeDatos({
      appVariant: 'development',
      createSessionUUID: () => {
        recoverySequence += 1;
        return `ses-dev-rollback-000${recoverySequence}`;
      },
      onMigrationCheckpoint: async (name) => {
        if (name === 'after-dev-session-uuid-recovery') throw new Error('fallo tras recovery dev');
      },
    })).rejects.toThrow(/fallo tras recovery dev/i);

    await expect(snapshotSemantico(dbV7)).resolves.toEqual(antes);
    const version = await dbV7.getFirstAsync('PRAGMA user_version');
    expect(version.user_version).toBe(7);
  });

  test('Dev conserva el bloqueo ante sesiones huerfanas o estados invalidos', async () => {
    for (const caso of ['huerfana', 'estado']) {
      jest.resetModules();
      const sqlite = require('expo-sqlite');
      sqlite.__reset();
      const dbV7 = await sqlite.openDatabaseAsync('biblioteca.db');
      await crearFixtureHistorico(dbV7, 7);
      if (caso === 'huerfana') {
        await dbV7.runAsync("UPDATE sesiones_lectura SET libro_uuid = 'book-inexistente-0001' WHERE id = 1");
      } else {
        await dbV7.runAsync("UPDATE sesiones_lectura SET estado = 'cerrada' WHERE id = 1");
      }
      const antes = await snapshotSemantico(dbV7);
      const database = require('../src/database');

      await expect(database.inicializarBaseDeDatos({ appVariant: 'development' })).rejects.toThrow(
        caso === 'huerfana' ? /sesiones.*hu/i : /sesiones.*estados/i
      );
      await expect(snapshotSemantico(dbV7)).resolves.toEqual(antes);
      const version = await dbV7.getFirstAsync('PRAGMA user_version');
      expect(version.user_version).toBe(7);
    }
  });

  test('registra una sesión, calcula páginas y expone métricas mensuales reales', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-07-11T14:00:00.000Z'));
    try {
      const { database } = loadSubject();
      await database.inicializarBaseDeDatos();
      const bookId = await database.insertarLibro({
        titulo: 'Lectura medida',
        autor: 'Autora',
        paginas_totales: 300,
        pagina_actual: 40,
        estado: 'leyendo',
      });
      const book = await database.obtenerLibroPorId(bookId);

      const active = await database.iniciarSesionLectura(book.uuid, 40);
      expect(active).toMatchObject({
        libro_uuid: book.uuid,
        hora_fin: null,
        paginas_leidas: 0,
        pagina_inicio: 40,
        pagina_fin: null,
        duracion_segundos: null,
      });
      await expect(database.obtenerSesionActiva(book.uuid)).resolves.toMatchObject({ id: active.id });

      jest.setSystemTime(new Date('2026-07-11T14:45:00.000Z'));
      const finished = await database.terminarSesionLectura(book.uuid, 65);
      expect(finished).toMatchObject({
        paginas_leidas: 25,
        pagina_inicio: 40,
        pagina_fin: 65,
        duracion_segundos: 2700,
        minutos: 45,
      });
      await expect(database.obtenerSesionActiva(book.uuid)).resolves.toBeNull();
      await expect(database.obtenerLibroPorId(bookId)).resolves.toMatchObject({ pagina_actual: 65 });
      const db = await database.getDatabase();
      await expect(db.runAsync(
        `INSERT INTO sesiones_lectura
          (uuid, libro_uuid, fecha, hora_inicio, hora_fin, paginas_leidas)
         VALUES (?, ?, ?, ?, ?, ?)`,
        'ses-duplicate-hora01',
        book.uuid,
        active.fecha,
        active.hora_inicio,
        finished.hora_fin,
        25
      )).rejects.toThrow(/UNIQUE/i);

      const chronicles = await database.obtenerCronicas();
      expect(chronicles.metricas).toMatchObject({
        paginas_acumuladas: 65,
        paginas_mes: 25,
        minutos_mes: 45,
        racha_dias: 1,
      });
    } finally {
      jest.useRealTimers();
    }
  });

  test('revierte el cierre de sesión si falla la actualización de progreso', async () => {
    const { database, sqlite } = loadSubject();
    await database.inicializarBaseDeDatos();
    const bookId = await database.insertarLibro({
      titulo: 'Sesión atómica',
      paginas_totales: 120,
      pagina_actual: 10,
      estado: 'leyendo',
    });
    const book = await database.obtenerLibroPorId(bookId);
    const active = await database.iniciarSesionLectura(book.uuid, 10);
    sqlite.__failNextBookUpdate(new Error('fallo forzado al actualizar progreso'));

    await expect(database.terminarSesionLectura(book.uuid, 25)).rejects.toThrow('fallo forzado');

    await expect(database.obtenerSesionActiva(book.uuid)).resolves.toMatchObject({
      id: active.id,
      hora_fin: null,
      paginas_leidas: 0,
      pagina_inicio: 10,
    });
    await expect(database.obtenerLibroPorId(bookId)).resolves.toMatchObject({ pagina_actual: 10 });
  });

  test('busca por prefijo con FTS5 y combina el filtro de etiquetas', async () => {
    const { database } = loadSubject();
    await database.inicializarBaseDeDatos();
    const cienId = await database.insertarLibro({
      titulo: 'Cien años de soledad',
      autor: 'Gabriel García Márquez',
      estado: 'quiero leer',
      pagina_actual: 0,
    });
    await database.insertarLibro({
      titulo: 'El Aleph',
      autor: 'Jorge Luis Borges',
      estado: 'quiero leer',
      pagina_actual: 0,
    });
    const cien = await database.obtenerLibroPorId(cienId);
    const clasico = await database.crearEtiqueta('Clásicos');
    await database.asignarEtiquetaALibro(cien.uuid, clasico.uuid);

    await expect(database.obtenerEtiquetasDeLibro(cien.uuid)).resolves.toEqual([
      expect.objectContaining({ uuid: clasico.uuid, nombre: 'Clásicos' }),
    ]);

    await expect(database.buscarLibros({ texto: 'soled' })).resolves.toEqual([
      expect.objectContaining({ titulo: 'Cien años de soledad' }),
    ]);
    await expect(database.buscarLibros({ texto: 'gabriel', etiquetaUuid: clasico.uuid })).resolves.toEqual([
      expect.objectContaining({ uuid: cien.uuid }),
    ]);
    await expect(database.buscarLibros({ texto: 'borges', etiquetaUuid: clasico.uuid })).resolves.toEqual([]);
    await expect(database.obtenerEtiquetas()).resolves.toEqual([
      expect.objectContaining({ nombre: 'Clásicos', cantidad: 1 }),
    ]);
  });

  test('detecta como duplicados el ISBN-10 y su ISBN-13 equivalente', async () => {
    const { database } = loadSubject();
    await database.inicializarBaseDeDatos();
    const id = await database.insertarLibro({
      isbn: '0306406152',
      titulo: 'Edición equivalente',
      estado: 'quiero leer',
      pagina_actual: 0,
    });

    await expect(database.obtenerLibroPorISBN('9780306406157')).resolves.toMatchObject({ id });
  });

  test('restaurar dos veces el mismo UUID actualiza sin duplicar filas', async () => {
    const { database, sqlite, fileSystem, documentPicker } = loadSubject();
    await database.inicializarBaseDeDatos();
    const backupFile = new fileSystem.File(fileSystem.Paths.cache, 'backup.json');
    backupFile.create();

    const backup = {
      tipo: 'mi-biblioteca-backup',
      version: 2,
      libros: [{
        uuid: '12345678-1234-4234-8234-123456789abc',
        isbn: null,
        titulo: 'Primera versión',
        autor: 'Autora',
        portada_url: null,
        paginas_totales: 200,
        pagina_actual: 20,
        estado: 'leyendo',
        calificacion: null,
        notas: null,
        fecha_agregado: '2026-01-01T00:00:00.000Z',
      }],
    };
    backupFile.write(JSON.stringify(backup));
    documentPicker.__setResult({ canceled: false, assets: [{ uri: backupFile.uri }] });

    await database.importarBackupJSON();
    backup.libros[0].titulo = 'Versión actualizada';
    backupFile.write(JSON.stringify(backup));
    await database.importarBackupJSON();

    const rows = sqlite.__getState().misLibros;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      uuid: backup.libros[0].uuid,
      titulo: 'Versión actualizada',
    });
  });

  test('exporta un backup versión 7 con campos actuales de libros y sesiones', async () => {
    const { database } = loadSubject();
    await database.inicializarBaseDeDatos();
    const bookId = await database.insertarLibro({
      titulo: 'Libro respaldado', autor: 'Autora', paginas_totales: 180,
      pagina_actual: 12, estado: 'leyendo', fecha_inicio_lectura: '2026-07-01',
    });
    const book = await database.obtenerLibroPorId(bookId);
    await database.addDeseo({ titulo: 'Deseo respaldado', prioridad: 'alta' });
    const etiqueta = await database.crearEtiqueta('Favoritos');
    await database.asignarEtiquetaALibro(book.uuid, etiqueta.uuid);
    const db = await database.getDatabase();
    await db.runAsync(
      `INSERT INTO sesiones_lectura
        (uuid, libro_uuid, fecha, hora_inicio, hora_fin, paginas_leidas, pagina_inicio,
         pagina_fin, duracion_segundos, estado, origen, nota, duracion_acumulada_segundos,
         ultimo_inicio, pausada_en, fecha_creacion, fecha_actualizacion, editada)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      'ses-export-active-0001', book.uuid, '2026-07-10', '2026-07-10T10:00:00.000Z',
      null, 0, 12, null, null, 'activa', 'cronometro', 'En pausa',
      930, '2026-07-10T10:10:00.000Z', '2026-07-10T10:25:30.000Z',
      '2026-07-10T10:00:00.000Z', '2026-07-10T10:25:30.000Z', 1
    );
    await db.runAsync(
      `INSERT INTO sesiones_lectura
        (uuid, libro_uuid, fecha, hora_inicio, hora_fin, paginas_leidas, pagina_inicio,
         pagina_fin, duracion_segundos, estado, origen, nota, duracion_acumulada_segundos,
         ultimo_inicio, pausada_en, fecha_creacion, fecha_actualizacion, editada)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      'ses-export-exact-0091', book.uuid, '2026-07-10', '2026-07-10T11:00:00.000Z',
      '2026-07-10T11:01:31.000Z', 3, 12, 15, 91, 'completada', 'manual', 'Exacta',
      91, null, null, '2026-07-10T11:00:00.000Z', '2026-07-10T11:01:31.000Z', 0
    );

    const documento = await database.crearDocumentoBackupJSON();
    const backup = JSON.parse(documento.contenido);

    expect(backup).toMatchObject({ tipo: 'mi-biblioteca-backup', version: 7 });
    expect(backup.libros).toEqual([expect.objectContaining({
      uuid: book.uuid,
      fecha_inicio_lectura: '2026-07-01',
      fecha_fin: null,
      portada_base64: null,
    })]);
    expect(backup.lista_compras).toEqual([expect.objectContaining({ titulo: 'Deseo respaldado' })]);
    expect(backup.etiquetas).toEqual([expect.objectContaining({ uuid: etiqueta.uuid, nombre: 'Favoritos' })]);
    expect(backup.libro_etiquetas).toEqual([
      expect.objectContaining({ libro_uuid: book.uuid, etiqueta_uuid: etiqueta.uuid }),
    ]);
    expect(backup.sesiones_lectura).toEqual([
      expect.objectContaining({
        uuid: 'ses-export-active-0001',
        libro_uuid: book.uuid,
        estado: 'activa',
        origen: 'cronometro',
        nota: 'En pausa',
        hora_fin: null,
        paginas_leidas: 0,
        pagina_inicio: 12,
        pagina_fin: null,
        duracion_segundos: null,
        duracion_acumulada_segundos: 930,
        pausada_en: '2026-07-10T10:25:30.000Z',
        editada: 1,
      }),
      expect.objectContaining({
        uuid: 'ses-export-exact-0091',
        estado: 'completada',
        origen: 'manual',
        duracion_segundos: 91,
        duracion_acumulada_segundos: 91,
        hora_inicio: '2026-07-10T11:00:00.000Z',
        hora_fin: '2026-07-10T11:01:31.000Z',
      }),
    ]);
  });

  test('cancelar Document Picker no intenta importar', async () => {
    const { database } = loadSubject();
    await database.inicializarBaseDeDatos();
    await expect(database.seleccionarBackupParaImportar()).resolves.toEqual({ cancelado: true });
  });

  test('rechaza un archivo sin extensión JSON antes de leerlo', async () => {
    const { database, documentPicker } = loadSubject();
    await database.inicializarBaseDeDatos();
    documentPicker.__setResult({
      canceled: false,
      assets: [{ uri: 'content://downloads/respaldo.txt', name: 'respaldo.txt', mimeType: 'text/plain' }],
    });
    await expect(database.seleccionarBackupParaImportar()).rejects.toThrow(/\.json/i);
  });

  test('rechaza respaldos demasiado grandes antes de leer, parsear o tocar SQLite', async () => {
    const { database, sqlite, fileSystem, documentPicker } = loadSubject();
    await database.inicializarBaseDeDatos();
    const before = sqlite.__getState();
    documentPicker.__setResult({
      canceled: false,
      assets: [{
        uri: 'content://downloads/gigante.json',
        name: 'gigante.json',
        mimeType: 'application/json',
        size: 6,
      }],
    });

    await expect(database.importarBackupJSON({ maxBackupImportBytes: 5 })).rejects.toThrow(/32 MB/i);

    expect(fileSystem.__textCalls()).toBe(0);
    expect(sqlite.__getState().misLibros).toEqual(before.misLibros);
    expect(sqlite.__getState().listaCompras).toEqual(before.listaCompras);
  });

  test('usa FileSystem como fallback de tamaño y permite archivo exactamente en el límite', async () => {
    const { database, fileSystem, documentPicker } = loadSubject();
    await database.inicializarBaseDeDatos();
    const backupFile = new fileSystem.File(fileSystem.Paths.cache, 'limite.json');
    const contenido = JSON.stringify({
      tipo: 'mi-biblioteca-backup',
      version: 7,
      libros: [],
      lista_compras: [],
      etiquetas: [],
      libro_etiquetas: [],
      sesiones_lectura: [],
    });
    backupFile.create();
    backupFile.write(contenido);
    documentPicker.__setResult({
      canceled: false,
      assets: [{ uri: backupFile.uri, name: 'limite.json', mimeType: 'application/json' }],
    });

    await expect(database.seleccionarBackupParaImportar({ maxBackupImportBytes: contenido.length }))
      .resolves.toMatchObject({ cancelado: false, resumen: { version: 7 } });
    expect(fileSystem.__textCalls()).toBe(1);
  });

  test('un archivo de 0 bytes pasa el límite y queda en validación JSON existente', async () => {
    const { database, fileSystem, documentPicker } = loadSubject();
    await database.inicializarBaseDeDatos();
    const backupFile = new fileSystem.File(fileSystem.Paths.cache, 'vacio.json');
    backupFile.create();
    backupFile.write('');
    documentPicker.__setResult({
      canceled: false,
      assets: [{ uri: backupFile.uri, name: 'vacio.json', mimeType: 'application/json', size: 0 }],
    });

    await expect(database.seleccionarBackupParaImportar({ maxBackupImportBytes: 0 })).rejects.toThrow(/JSON válido/i);
    expect(fileSystem.__textCalls()).toBe(1);
  });

  test('rechaza tamaño desconocido sin leer el archivo', async () => {
    const { database, fileSystem, documentPicker } = loadSubject();
    await database.inicializarBaseDeDatos();
    documentPicker.__setResult({
      canceled: false,
      assets: [{ uri: 'content://downloads/desconocido.json', name: 'desconocido.json', mimeType: 'application/json' }],
    });

    await expect(database.seleccionarBackupParaImportar()).rejects.toThrow(/verificar el tamaño/i);

    expect(fileSystem.__textCalls()).toBe(0);
  });

  test('rechaza contenido real mayor al límite antes de JSON.parse', async () => {
    const { database, sqlite, fileSystem, documentPicker } = loadSubject();
    await database.inicializarBaseDeDatos();
    const before = sqlite.__getState();
    const backupFile = new fileSystem.File(fileSystem.Paths.cache, 'multibyte.json');
    backupFile.create();
    backupFile.write('éé{');
    documentPicker.__setResult({
      canceled: false,
      assets: [{ uri: backupFile.uri, name: 'multibyte.json', mimeType: 'application/json', size: 3 }],
    });

    await expect(database.seleccionarBackupParaImportar({ maxBackupImportBytes: 3 })).rejects.toThrow(/32 MB/i);

    expect(fileSystem.__textCalls()).toBe(1);
    expect(sqlite.__getState().misLibros).toEqual(before.misLibros);
  });

  test('rechaza contenido JSON mal formado y refresca revisiones tras una importación válida', async () => {
    const { database, fileSystem, documentPicker } = loadSubject();
    const revisions = require('../src/database/revisions');
    await database.inicializarBaseDeDatos();
    const backupFile = new fileSystem.File(fileSystem.Paths.cache, 'respaldo.json');
    backupFile.create();
    backupFile.write('{mal formado');
    documentPicker.__setResult({
      canceled: false,
      assets: [{ uri: backupFile.uri, name: 'respaldo.json', mimeType: 'application/json' }],
    });
    await expect(database.seleccionarBackupParaImportar()).rejects.toThrow(/JSON válido/i);

    const before = revisions.getDatabaseRevisions();
    const result = await database.ejecutarImportacionBackup({
      tipo: 'mi-biblioteca-backup',
      version: 6,
      libros: [],
      lista_compras: [],
      etiquetas: [],
      libro_etiquetas: [],
      sesiones_lectura: [],
    });
    const after = revisions.getDatabaseRevisions();
    expect(result.modo).toBe('fusionar');
    expect(after.booksRevision).toBe(before.booksRevision + 1);
    expect(after.sessionsRevision).toBe(before.sessionsRevision + 1);
    expect(after.tagsRevision).toBe(before.tagsRevision + 1);
    expect(after.wishlistRevision).toBe(before.wishlistRevision + 1);
  });

  test('restaura todas las entidades sin duplicarlas al repetir la importación', async () => {
    const { database, sqlite, fileSystem, documentPicker } = loadSubject();
    await database.inicializarBaseDeDatos();
    const backupFile = new fileSystem.File(fileSystem.Paths.cache, 'backup-completo.json');
    backupFile.create();
    const bookUuid = 'aaaaaaaa-1234-4234-8234-123456789abc';
    const wishUuid = 'bbbbbbbb-1234-4234-8234-123456789abc';
    const tagUuid = 'cccccccc-1234-4234-8234-123456789abc';
    backupFile.write(JSON.stringify({
      tipo: 'mi-biblioteca-backup', version: 6,
      libros: [{
        uuid: bookUuid, titulo: 'Libro completo', autor: 'Autor', paginas_totales: 200,
        pagina_actual: 30, estado: 'leyendo', fecha_agregado: '2026-07-01T00:00:00.000Z',
      }],
      lista_compras: [{
        uuid: wishUuid, titulo: 'Deseo completo', prioridad: 'media',
        fecha_agregado: '2026-07-02T00:00:00.000Z',
        estado: 'adquirido', fecha_resolucion: '2026-07-05T00:00:00.000Z',
        libro_uuid_adquirido: bookUuid,
      }],
      etiquetas: [{ uuid: tagUuid, nombre: 'Ensayo' }],
      libro_etiquetas: [{ libro_uuid: bookUuid, etiqueta_uuid: tagUuid }],
      sesiones_lectura: [{
        libro_uuid: bookUuid, fecha: '2026-07-10', hora_inicio: '2026-07-10T10:00:00.000Z',
        hora_fin: '2026-07-10T10:01:31.000Z', paginas_leidas: 18,
        pagina_inicio: 30, pagina_fin: 48, duracion_segundos: 91,
      }],
    }));
    documentPicker.__setResult({ canceled: false, assets: [{ uri: backupFile.uri }] });

    await database.importarBackupJSON();
    await database.importarBackupJSON();

    const state = sqlite.__getState();
    expect(state.misLibros).toHaveLength(1);
    expect(state.listaCompras).toEqual([
      expect.objectContaining({
        estado: 'adquirido', libro_uuid_adquirido: bookUuid,
        fecha_resolucion: '2026-07-05T00:00:00.000Z',
      }),
    ]);
    expect(state.etiquetas).toEqual([expect.objectContaining({ uuid: tagUuid, nombre: 'Ensayo' })]);
    expect(state.libroEtiquetas).toEqual([
      expect.objectContaining({ libro_uuid: bookUuid, etiqueta_uuid: tagUuid }),
    ]);
    expect(state.sesionesLectura).toEqual([
      expect.objectContaining({
        libro_uuid: bookUuid, paginas_leidas: 18,
        pagina_inicio: 30, pagina_fin: 48, duracion_segundos: 91,
      }),
    ]);
  });

  test('Merge y Replace reutilizan el límite de tamaño del archivo seleccionado', async () => {
    const { database, sqlite, fileSystem, documentPicker } = loadSubject();
    await database.inicializarBaseDeDatos();
    await database.insertarLibro({ uuid: 'book-local-limit-0001', titulo: 'Local protegido' });
    const backup = {
      tipo: 'mi-biblioteca-backup',
      version: 7,
      libros: [{ uuid: 'book-import-limit-01', titulo: 'Importado por límite', estado: 'quiero leer', pagina_actual: 0 }],
      lista_compras: [],
      etiquetas: [],
      libro_etiquetas: [],
      sesiones_lectura: [],
    };
    const contenido = JSON.stringify(backup);
    const { medirBytesUTF8 } = require('../src/services/backupFileService');
    const contenidoBytes = medirBytesUTF8(contenido);
    const backupFile = new fileSystem.File(fileSystem.Paths.cache, 'merge-replace.json');
    backupFile.create();
    backupFile.write(contenido);

    documentPicker.__setResult({
      canceled: false,
      assets: [{ uri: backupFile.uri, name: 'merge-replace.json', mimeType: 'application/json', size: contenidoBytes }],
    });
    await expect(database.importarBackupJSON({ maxBackupImportBytes: contenidoBytes }))
      .resolves.toMatchObject({ modo: 'fusionar', importados: 1 });
    expect(sqlite.__getState().misLibros).toHaveLength(2);

    documentPicker.__setResult({
      canceled: false,
      assets: [{ uri: backupFile.uri, name: 'merge-replace.json', mimeType: 'application/json', size: contenidoBytes + 1 }],
    });
    await expect(database.importarBackupJSON({
      modo: 'reemplazar',
      confirmadoReemplazo: true,
      maxBackupImportBytes: contenidoBytes,
    })).rejects.toThrow(/32 MB/i);
    expect(sqlite.__getState().misLibros).toHaveLength(2);

    documentPicker.__setResult({
      canceled: false,
      assets: [{ uri: backupFile.uri, name: 'merge-replace.json', mimeType: 'application/json', size: contenidoBytes }],
    });
    await expect(database.importarBackupJSON({
      modo: 'reemplazar',
      confirmadoReemplazo: true,
      maxBackupImportBytes: contenidoBytes,
    })).resolves.toMatchObject({ modo: 'reemplazar', importados: 1 });
    expect(sqlite.__getState().misLibros).toEqual([
      expect.objectContaining({ uuid: 'book-import-limit-01', titulo: 'Importado por límite' }),
    ]);
  });

  test('revierte INSERT y conserva el deseo si falla la resolución final', async () => {
    const { database, sqlite } = loadSubject();
    await database.inicializarBaseDeDatos();
    const wishId = await database.addDeseo({
      titulo: 'Libro transaccional',
      autor: 'Autor',
      prioridad: 'alta',
    });
    const db = await database.getDatabase();
    await db.execAsync(`
      CREATE TRIGGER fallo_resolucion_deseo
      BEFORE UPDATE OF estado ON lista_compras
      WHEN new.estado = 'adquirido'
      BEGIN
        SELECT RAISE(ABORT, 'fallo forzado al resolver deseo');
      END;
    `);

    await expect(database.marcarComoAdquirido(wishId)).rejects.toThrow('fallo forzado');

    const state = sqlite.__getState();
    expect(state.misLibros).toHaveLength(0);
    expect(state.listaCompras).toHaveLength(1);
    expect(state.listaCompras[0]).toMatchObject({
      id: wishId,
      titulo: 'Libro transaccional',
      estado: 'activo',
      fecha_resolucion: null,
      libro_uuid_adquirido: null,
    });
  });

  test('impide duración negativa, página final invertida y doble finalización', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-07-12T14:00:00.000Z'));
    try {
      const { database } = loadSubject();
      await database.inicializarBaseDeDatos();
      const bookId = await database.insertarLibro({
        titulo: 'Sesión protegida', paginas_totales: 100, pagina_actual: 20, estado: 'leyendo',
      });
      const book = await database.obtenerLibroPorId(bookId);
      await database.iniciarSesionLectura(book.uuid, 20);

      await expect(database.terminarSesionLectura(book.uuid, 19)).rejects.toThrow(/menor/i);
      jest.setSystemTime(new Date('2026-07-12T13:59:00.000Z'));
      await expect(database.terminarSesionLectura(book.uuid, 25)).rejects.toThrow(/duración/i);
      await expect(database.obtenerSesionActiva(book.uuid)).resolves.toMatchObject({ pagina_inicio: 20, hora_fin: null });

      jest.setSystemTime(new Date('2026-07-12T14:01:00.000Z'));
      await expect(database.terminarSesionLectura(book.uuid, 25)).resolves.toMatchObject({
        pagina_fin: 25, paginas_leidas: 5, duracion_segundos: 60,
      });
      await expect(database.terminarSesionLectura(book.uuid, 30)).rejects.toThrow(/sesión activa/i);
    } finally {
      jest.useRealTimers();
    }
  });

  test('restaura un backup versión 5 completando las columnas nuevas con NULL', async () => {
    const { database, sqlite, fileSystem, documentPicker } = loadSubject();
    await database.inicializarBaseDeDatos();
    const backupFile = new fileSystem.File(fileSystem.Paths.cache, 'backup-v5.json');
    backupFile.create();
    const bookUuid = 'dddddddd-1234-4234-8234-123456789abc';
    backupFile.write(JSON.stringify({
      tipo: 'mi-biblioteca-backup',
      version: 5,
      libros: [{
        uuid: bookUuid, titulo: 'Libro legado', estado: 'leyendo', pagina_actual: 22,
        paginas_totales: 100, fecha_agregado: '2026-06-01T00:00:00.000Z',
      }],
      lista_compras: [{
        uuid: 'eeeeeeee-1234-4234-8234-123456789abc', titulo: 'Deseo legado',
        prioridad: 'media', fecha_agregado: '2026-06-02T00:00:00.000Z',
      }],
      sesiones_lectura: [{
        libro_uuid: bookUuid, fecha: '2026-06-03',
        hora_inicio: '2026-06-03T10:00:00.000Z', hora_fin: '2026-06-03T10:20:00.000Z',
        paginas_leidas: 12,
      }, {
        libro_uuid: bookUuid, fecha: '2026-06-04',
        hora_inicio: '2026-06-04T11:00:00.000Z', hora_fin: '2026-06-04T10:00:00.000Z',
        paginas_leidas: 7,
      }],
    }));
    documentPicker.__setResult({ canceled: false, assets: [{ uri: backupFile.uri }] });

    await database.importarBackupJSON();

    const state = sqlite.__getState();
    expect(state.listaCompras[0]).toMatchObject({ estado: 'activo', fecha_resolucion: null });
    expect(state.sesionesLectura[0]).toMatchObject({
      paginas_leidas: 12,
      pagina_inicio: null,
      pagina_fin: null,
      duracion_segundos: 1200,
    });
    expect(state.sesionesLectura[1]).toMatchObject({
      paginas_leidas: 7,
      pagina_inicio: null,
      pagina_fin: null,
      duracion_segundos: null,
    });
  });

  test('adquirir conserva el deseo, lo vincula al libro y deja de mostrarlo como activo', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-07-15T12:00:00.000Z'));
    try {
      const { database, sqlite } = loadSubject();
      await database.inicializarBaseDeDatos();
      const wishId = await database.addDeseo({ titulo: 'Historia preservada', autor: 'Autor' });

      const bookId = await database.marcarComoAdquirido(wishId);
      const book = await database.obtenerLibroPorId(bookId);
      const state = sqlite.__getState();

      expect(state.listaCompras).toHaveLength(1);
      expect(state.listaCompras[0]).toMatchObject({
        id: wishId,
        estado: 'adquirido',
        libro_uuid_adquirido: book.uuid,
        fecha_resolucion: '2026-07-15T12:00:00.000Z',
      });
      await expect(database.getDeseos()).resolves.toEqual([]);
    } finally {
      jest.useRealTimers();
    }
  });

  test('descartar conserva el historial, no crea un libro y deja de mostrar el deseo como activo', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-07-15T13:00:00.000Z'));
    try {
      const { database, sqlite } = loadSubject();
      await database.inicializarBaseDeDatos();
      const wishId = await database.addDeseo({ titulo: 'Deseo descartado', autor: 'Autor' });

      await expect(database.deleteDeseo(wishId)).resolves.toBe(1);
      const state = sqlite.__getState();

      expect(state.listaCompras).toHaveLength(1);
      expect(state.listaCompras[0]).toMatchObject({
        id: wishId,
        estado: 'descartado',
        libro_uuid_adquirido: null,
        fecha_resolucion: '2026-07-15T13:00:00.000Z',
      });
      expect(state.misLibros).toHaveLength(0);
      await expect(database.getDeseos()).resolves.toEqual([]);
      await expect(database.marcarComoAdquirido(wishId)).rejects.toThrow(/ya no está activo/i);
    } finally {
      jest.useRealTimers();
    }
  });
});
