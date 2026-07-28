function loadSubject() {
  jest.resetModules();
  const sqlite = require('expo-sqlite');
  const fileSystem = require('expo-file-system');
  sqlite.__reset();
  fileSystem.__reset();
  return {
    sqlite,
    fileSystem,
    database: require('../src/database'),
  };
}

async function seedSyntheticBridgeData(database, fileSystem) {
  await database.inicializarBaseDeDatos();
  const db = await database.getDatabase();

  const cover = new fileSystem.File('file:///virtual/document/valid-cover.jpg');
  cover.create();
  cover.write(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]));

  await db.runAsync(
    `INSERT INTO mis_libros
      (uuid, isbn, titulo, autor, portada_url, paginas_totales, pagina_actual, estado,
       calificacion, notas, fecha_agregado, fecha_fin)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    'book-bridge-0001',
    '9780000000001',
    'Libro puente uno',
    'Autora puente',
    cover.uri,
    200,
    25,
    'leyendo',
    5,
    'Nota sintética preservada',
    '2026-07-01T10:00:00.000Z',
    null
  );
  await db.runAsync(
    `INSERT INTO mis_libros
      (uuid, isbn, titulo, autor, portada_url, paginas_totales, pagina_actual, estado,
       calificacion, notas, fecha_agregado, fecha_fin)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    'book-bridge-0002',
    null,
    'Libro puente dos',
    null,
    'file:///virtual/document/missing-cover.jpg',
    null,
    0,
    'quiero leer',
    null,
    null,
    '2026-07-02T10:00:00.000Z',
    null
  );
  await db.runAsync(
    `INSERT INTO lista_compras
      (uuid, titulo, autor, prioridad, precio_estimado, fecha_agregado, estado, fecha_resolucion, libro_uuid_adquirido)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    'wish-bridge-0001',
    'Deseo puente',
    'Autor deseo',
    'alta',
    123,
    '2026-07-03T10:00:00.000Z',
    'activo',
    null,
    null
  );
  await db.runAsync(
    'INSERT INTO etiquetas (uuid, nombre, fecha_creacion) VALUES (?, ?, ?)',
    'tag-bridge-00001',
    'Etiqueta puente',
    '2026-07-04T10:00:00.000Z'
  );
  await db.runAsync(
    'INSERT INTO libro_etiquetas (libro_uuid, etiqueta_uuid) VALUES (?, ?)',
    'book-bridge-0001',
    'tag-bridge-00001'
  );
  await db.runAsync(
    `INSERT INTO sesiones_lectura
      (libro_uuid, fecha, hora_inicio, hora_fin, paginas_leidas, pagina_inicio, pagina_fin, duracion_segundos)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    'book-bridge-0001',
    '2026-07-05',
    '2026-07-05T10:00:00.000Z',
    null,
    0,
    25,
    null,
    null
  );
  await db.runAsync(
    `INSERT INTO sesiones_lectura
      (libro_uuid, fecha, hora_inicio, hora_fin, paginas_leidas, pagina_inicio, pagina_fin, duracion_segundos)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    'book-bridge-0001',
    '2026-07-05',
    '2026-07-05T11:00:00.000Z',
    '2026-07-05T11:30:00.000Z',
    15,
    25,
    40,
    1800
  );
  await db.runAsync(
    `INSERT INTO sesiones_lectura
      (libro_uuid, fecha, hora_inicio, hora_fin, paginas_leidas, pagina_inicio, pagina_fin, duracion_segundos)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    'book-bridge-0001',
    '2026-07-05',
    '2026-07-05T12:00:00.000Z',
    '2026-07-05T12:05:00.000Z',
    0,
    40,
    null,
    300
  );

  return db;
}

describe('puente de exportación Preview', () => {
  test('mantiene DATABASE_VERSION 6 y exporta backup 7 sin escribir en SQLite', async () => {
    const { database, fileSystem } = loadSubject();
    const db = await seedSyntheticBridgeData(database, fileSystem);
    const beforeColumns = await db.getAllAsync('PRAGMA table_info(sesiones_lectura)');
    const beforeVersion = await db.getFirstAsync('PRAGMA user_version');
    const execSpy = jest.spyOn(db, 'execAsync');
    const runSpy = jest.spyOn(db, 'runAsync');

    const firstDocument = await database.crearDocumentoBackupJSON(new Date('2026-07-10T10:00:00.000Z'));
    const secondDocument = await database.crearDocumentoBackupJSON(new Date('2026-07-10T10:00:00.000Z'));
    const first = JSON.parse(firstDocument.contenido);
    const second = JSON.parse(secondDocument.contenido);
    const afterColumns = await db.getAllAsync('PRAGMA table_info(sesiones_lectura)');
    const afterVersion = await db.getFirstAsync('PRAGMA user_version');

    expect(database.DATABASE_VERSION).toBe(6);
    expect(database.BACKUP_VERSION).toBe(7);
    expect(beforeVersion.user_version).toBe(6);
    expect(afterVersion.user_version).toBe(6);
    expect(beforeColumns.map((column) => column.name)).not.toContain('estado');
    expect(afterColumns.map((column) => column.name)).not.toContain('estado');
    expect(execSpy).not.toHaveBeenCalled();
    expect(runSpy).not.toHaveBeenCalled();
    expect(first).toMatchObject({
      tipo: 'mi-biblioteca-backup',
      version: 7,
      advertencias_exportacion: { portadas_no_incluidas: 1 },
    });
    expect(second.sesiones_lectura.map((session) => session.uuid))
      .toEqual(first.sesiones_lectura.map((session) => session.uuid));
  });

  test('preserva entidades históricas y transforma sesiones en memoria para backup 7', async () => {
    const { database, fileSystem } = loadSubject();
    await seedSyntheticBridgeData(database, fileSystem);

    const document = await database.crearDocumentoBackupJSON(new Date('2026-07-10T10:00:00.000Z'));
    const backup = JSON.parse(document.contenido);
    const [active, completed, pending] = backup.sesiones_lectura;

    expect(backup.libros).toEqual([
      expect.objectContaining({
        uuid: 'book-bridge-0002',
        titulo: 'Libro puente dos',
        fecha_inicio_lectura: null,
        portada_base64: null,
      }),
      expect.objectContaining({
        uuid: 'book-bridge-0001',
        titulo: 'Libro puente uno',
        pagina_actual: 25,
        notas: 'Nota sintética preservada',
        fecha_inicio_lectura: null,
        portada_base64: expect.stringMatching(/^\/9j/),
      }),
    ]);
    expect(backup.lista_compras).toEqual([
      expect.objectContaining({ uuid: 'wish-bridge-0001', estado: 'activo' }),
    ]);
    expect(backup.etiquetas).toEqual([
      expect.objectContaining({ uuid: 'tag-bridge-00001', nombre: 'Etiqueta puente' }),
    ]);
    expect(backup.libro_etiquetas).toEqual([
      expect.objectContaining({ libro_uuid: 'book-bridge-0001', etiqueta_uuid: 'tag-bridge-00001' }),
    ]);

    expect(active).toMatchObject({
      uuid: expect.stringMatching(/^legacy-session-/),
      libro_uuid: 'book-bridge-0001',
      fecha: '2026-07-05',
      hora_inicio: '2026-07-05T10:00:00.000Z',
      hora_fin: null,
      paginas_leidas: 0,
      pagina_inicio: 25,
      pagina_fin: null,
      duracion_segundos: null,
      estado: 'activa',
      origen: 'cronometro',
      nota: null,
      duracion_acumulada_segundos: 0,
      ultimo_inicio: '2026-07-05T10:00:00.000Z',
      pausada_en: null,
      fecha_creacion: '2026-07-05T10:00:00.000Z',
      fecha_actualizacion: '2026-07-05T10:00:00.000Z',
      editada: 0,
    });
    expect(completed).toMatchObject({
      uuid: expect.stringMatching(/^legacy-session-/),
      hora_fin: '2026-07-05T11:30:00.000Z',
      paginas_leidas: 15,
      pagina_inicio: 25,
      pagina_fin: 40,
      duracion_segundos: 1800,
      estado: 'completada',
      origen: 'cronometro',
      duracion_acumulada_segundos: 1800,
      ultimo_inicio: null,
      pausada_en: null,
      editada: 0,
    });
    expect(pending).toMatchObject({
      uuid: expect.stringMatching(/^legacy-session-/),
      hora_fin: '2026-07-05T12:05:00.000Z',
      paginas_leidas: 0,
      pagina_inicio: 40,
      pagina_fin: null,
      duracion_segundos: 300,
      estado: 'pendiente',
      origen: 'cronometro',
      duracion_acumulada_segundos: 300,
      ultimo_inicio: null,
      pausada_en: null,
      editada: 0,
    });
  });

  test('transformar sesión histórica es determinístico y no usa UUID aleatorio', () => {
    const { database } = loadSubject();
    const session = {
      libro_uuid: 'book-bridge-0001',
      fecha: '2026-07-05',
      hora_inicio: '2026-07-05T10:00:00.000Z',
      hora_fin: null,
      paginas_leidas: 0,
    };

    expect(database.transformarSesionHistoricaParaBackupV7(session).uuid)
      .toBe(database.transformarSesionHistoricaParaBackupV7(session).uuid);
  });
});
