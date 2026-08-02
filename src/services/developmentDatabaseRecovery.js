import Constants from 'expo-constants';

function crearUUIDSeguro() {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-${Math.random().toString(36).slice(2, 12)}`;
}

function crearSesionUUID() {
  return `ses-${crearUUIDSeguro()}`;
}

function esDevelopmentVariant(options = {}) {
  const variant = options.appVariant ?? Constants?.expoConfig?.extra?.appVariant;
  return variant === 'development';
}

async function asignarUUIDUnico(db, id, usados, crearUUID = crearSesionUUID) {
  let uuid = crearUUID();
  while (usados.has(uuid)) uuid = crearUUID();
  usados.add(uuid);
  await db.runAsync('UPDATE sesiones_lectura SET uuid = ? WHERE id = ?', uuid, id);
  return uuid;
}

export async function recuperarUUIDSesionesDevelopment(db, options = {}) {
  if (!esDevelopmentVariant(options)) {
    return {
      skipped: true,
      nullCount: 0,
      emptyCount: 0,
      duplicateGroups: 0,
      repairedRows: 0,
    };
  }

  const crearUUID = options.createSessionUUID || crearSesionUUID;
  const sesiones = await db.getAllAsync('SELECT id, uuid FROM sesiones_lectura ORDER BY id ASC');
  const usados = new Set(
    sesiones
      .map((sesion) => String(sesion.uuid || '').trim())
      .filter(Boolean)
  );

  let nullCount = 0;
  let emptyCount = 0;
  let duplicateGroups = 0;
  let repairedRows = 0;

  for (const sesion of sesiones) {
    if (sesion.uuid === null || sesion.uuid === undefined) {
      nullCount += 1;
      await asignarUUIDUnico(db, sesion.id, usados, crearUUID);
      repairedRows += 1;
    } else if (String(sesion.uuid).trim() === '') {
      emptyCount += 1;
      await asignarUUIDUnico(db, sesion.id, usados, crearUUID);
      repairedRows += 1;
    }
  }

  const duplicadas = await db.getAllAsync(`
    SELECT uuid
    FROM sesiones_lectura
    WHERE uuid IS NOT NULL AND trim(uuid) <> ''
    GROUP BY uuid
    HAVING COUNT(*) > 1
    ORDER BY MIN(id) ASC
  `);

  duplicateGroups = duplicadas.length;
  for (const grupo of duplicadas) {
    const filas = await db.getAllAsync(
      'SELECT id, uuid FROM sesiones_lectura WHERE uuid = ? ORDER BY id ASC',
      grupo.uuid
    );
    for (const fila of filas.slice(1)) {
      await asignarUUIDUnico(db, fila.id, usados, crearUUID);
      repairedRows += 1;
    }
  }

  const report = {
    skipped: false,
    nullCount,
    emptyCount,
    duplicateGroups,
    repairedRows,
  };

  if (repairedRows > 0) {
    console.info('[DevDBRecovery] Sesiones reparadas', report);
  }

  return report;
}
