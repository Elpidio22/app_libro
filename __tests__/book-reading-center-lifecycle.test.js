import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import BookReadingCenter from '../src/components/BookReadingCenter';
import { useReadingSessionController } from '../src/hooks/useReadingSessionController';
import * as mockDatabase from '../src/database';

jest.mock('../src/database', () => ({
  actualizarLibro: jest.fn(async () => undefined),
  agregarSesionManual: jest.fn(async () => undefined),
  completarSesionDespues: jest.fn(async () => undefined),
  descartarSesionActiva: jest.fn(async () => undefined),
  editarSesionLectura: jest.fn(async () => undefined),
  eliminarSesionLectura: jest.fn(async () => undefined),
  guardarSesionActiva: jest.fn(async () => undefined),
  guardarSesionActivaConDuracionCorregida: jest.fn(async () => undefined),
  iniciarSesionLectura: jest.fn(async () => undefined),
  obtenerSesionActiva: jest.fn(),
  obtenerSesionesDeLibro: jest.fn(),
  pausarSesionLectura: jest.fn(async () => ({ estado: 'activa', duracion_segundos: 60, duracion_acumulada_segundos: 60 })),
  reanudarSesionLectura: jest.fn(async () => undefined),
}));

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createBook(uuid, titulo = `Libro ${uuid}`) {
  return {
    id: uuid === 'book-a' ? 1 : 2,
    uuid,
    titulo,
    autor: 'Autora',
    paginas_totales: 200,
    pagina_actual: 20,
    estado: 'leyendo',
    fecha_inicio_lectura: '2026-07-20',
    fecha_fin: null,
    fecha_agregado: '2026-07-20T10:00:00.000Z',
    notas: '',
  };
}

function createSession(uuid, nota) {
  return {
    id: uuid === 'ses-a' ? 1 : 2,
    uuid,
    libro_uuid: uuid === 'ses-a' ? 'book-a' : 'book-b',
    fecha: '2026-07-20',
    hora_inicio: '2026-07-20T10:00:00.000Z',
    hora_fin: '2026-07-20T10:30:00.000Z',
    paginas_leidas: 10,
    pagina_inicio: 20,
    pagina_fin: 30,
    duracion_segundos: 1800,
    duracion_acumulada_segundos: 1800,
    estado: 'completada',
    origen: 'manual',
    nota,
    editada: 0,
  };
}

function createActiveSession({ paused = false } = {}) {
  return {
    id: 20,
    uuid: 'active-session',
    libro_uuid: 'book-a',
    fecha: '2026-07-20',
    hora_inicio: '2026-07-20T10:00:00.000Z',
    hora_fin: null,
    paginas_leidas: 0,
    pagina_inicio: 20,
    pagina_fin: null,
    duracion_segundos: paused ? 300 : null,
    duracion_acumulada_segundos: paused ? 300 : 0,
    ultimo_inicio: paused ? '2026-07-20T10:00:00.000Z' : '2026-07-20T10:05:00.000Z',
    pausada_en: paused ? '2026-07-20T10:05:00.000Z' : null,
    estado: 'activa',
    origen: 'cronometro',
    nota: '',
  };
}

function ReadingCenterHarness({ book, onReload }) {
  const sessionController = useReadingSessionController(book, { onReload });
  return <BookReadingCenter book={book} sessionController={sessionController} />;
}

function enqueueLoad({ history = [], active = null } = {}) {
  const historyDeferred = deferred();
  const activeDeferred = deferred();
  mockDatabase.obtenerSesionesDeLibro.mockImplementationOnce(() => historyDeferred.promise);
  mockDatabase.obtenerSesionActiva.mockImplementationOnce(() => activeDeferred.promise);
  return {
    history: historyDeferred,
    active: activeDeferred,
    async resolve() {
      await act(async () => {
        historyDeferred.resolve(history);
        activeDeferred.resolve(active);
        await Promise.resolve();
      });
    },
    async reject(error) {
      await act(async () => {
        activeDeferred.resolve(null);
        historyDeferred.reject(error);
        await historyDeferred.promise.catch(() => {});
        await Promise.resolve();
      });
    },
  };
}

async function showHistory(screen) {
  await act(async () => {
    fireEvent.press(screen.getByText('Historial'));
    await Promise.resolve();
  });
}

describe('BookReadingCenter lifecycle guards', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('ignora una carga resuelta después del desmontaje sin mostrar errores tardíos', async () => {
    const load = enqueueLoad({ history: [createSession('ses-a', 'Nota tardía A')] });
    const screen = await render(<ReadingCenterHarness book={createBook('book-a')} />);

    await screen.unmount();
    await load.resolve();

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  test('ignora un error de carga después del desmontaje', async () => {
    const load = enqueueLoad();
    const screen = await render(<ReadingCenterHarness book={createBook('book-a')} />);

    await screen.unmount();
    await load.reject(new Error('fallo tardío'));

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  test('la última carga vigente gana cuando dos cargas se superponen', async () => {
    const loadA = enqueueLoad({ history: [createSession('ses-a', 'Nota antigua A')] });
    const screen = await render(<ReadingCenterHarness book={createBook('book-a')} />);
    const loadB = enqueueLoad({ history: [createSession('ses-b', 'Nota vigente B')] });

    await screen.rerender(<ReadingCenterHarness book={createBook('book-b')} />);
    await loadB.resolve();
    await showHistory(screen);
    expect(screen.getByText('Nota vigente B')).toBeTruthy();

    await loadA.resolve();
    expect(screen.getByText('Nota vigente B')).toBeTruthy();
    expect(screen.queryByText('Nota antigua A')).toBeNull();
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  test('un error obsoleto no tapa una carga reciente exitosa', async () => {
    const loadA = enqueueLoad();
    const screen = await render(<ReadingCenterHarness book={createBook('book-a')} />);
    const loadB = enqueueLoad({ history: [createSession('ses-b', 'B exitosa')] });

    await screen.rerender(<ReadingCenterHarness book={createBook('book-b')} />);
    await loadB.resolve();
    await showHistory(screen);
    await loadA.reject(new Error('fallo obsoleto A'));

    expect(screen.getByText('B exitosa')).toBeTruthy();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  test('un error vigente conserva el manejo de error actual', async () => {
    const load = enqueueLoad();
    await render(<ReadingCenterHarness book={createBook('book-a')} />);

    await load.reject(new Error('fallo vigente'));

    expect(consoleErrorSpy).toHaveBeenCalledWith(expect.objectContaining({ message: 'fallo vigente' }));
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  test('desmontar y remontar no comparte estado de vigencia entre instancias', async () => {
    const staleLoad = enqueueLoad({ history: [createSession('ses-a', 'Instancia vieja')] });
    const first = await render(<ReadingCenterHarness book={createBook('book-a')} />);
    await first.unmount();

    const freshLoad = enqueueLoad({ history: [createSession('ses-b', 'Instancia nueva')] });
    const second = await render(<ReadingCenterHarness book={createBook('book-b')} />);
    await freshLoad.resolve();
    await staleLoad.resolve();
    await showHistory(second);

    expect(second.getByText('Instancia nueva')).toBeTruthy();
    expect(second.queryByText('Instancia vieja')).toBeNull();
  });

  test('una acción válida puede recargar la información vigente sin quedar bloqueada', async () => {
    const initialLoad = enqueueLoad({ history: [] });
    const screen = await render(<ReadingCenterHarness book={createBook('book-a')} />);
    await initialLoad.resolve();
    const actionReload = enqueueLoad({ history: [createSession('ses-a', 'Recarga tras acción')] });

    await act(async () => {
      fireEvent.press(screen.getByText('INICIAR SESIÓN'));
      await Promise.resolve();
    });
    await actionReload.resolve();
    await showHistory(screen);

    expect(mockDatabase.iniciarSesionLectura).toHaveBeenCalledWith('book-a', 20);
    expect(screen.getByText('Recarga tras acción')).toBeTruthy();
  });

  test('muestra controles separados para pausar y detener una sesión activa', async () => {
    const initialLoad = enqueueLoad({ active: createActiveSession() });
    const screen = await render(<ReadingCenterHarness book={createBook('book-a')} />);
    await initialLoad.resolve();

    expect(screen.getByLabelText('Pausar sesión de lectura')).toBeTruthy();
    expect(screen.getByLabelText('Detener sesión de lectura')).toBeTruthy();
    expect(screen.queryByText('CERRAR SESION')).toBeNull();
  });

  test('pausar solo congela el cronómetro y no abre cierre ni guarda', async () => {
    const paused = createActiveSession({ paused: true });
    mockDatabase.pausarSesionLectura.mockResolvedValueOnce(paused);
    const initialLoad = enqueueLoad({ active: createActiveSession() });
    const screen = await render(<ReadingCenterHarness book={createBook('book-a')} />);
    await initialLoad.resolve();
    const actionReload = enqueueLoad({ active: paused });

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Pausar sesión de lectura'));
      await Promise.resolve();
    });
    await actionReload.resolve();

    expect(mockDatabase.pausarSesionLectura).toHaveBeenCalledWith('book-a');
    expect(mockDatabase.guardarSesionActiva).not.toHaveBeenCalled();
    expect(screen.queryByText('Cerrar sesión')).toBeNull();
    expect(screen.getByText('SESIÓN PAUSADA')).toBeTruthy();
  });

  test('una sesión pausada muestra reanudar y detener sin crear otra sesión', async () => {
    const resumed = createActiveSession();
    mockDatabase.reanudarSesionLectura.mockResolvedValueOnce(resumed);
    const initialLoad = enqueueLoad({ active: createActiveSession({ paused: true }) });
    const screen = await render(<ReadingCenterHarness book={createBook('book-a')} />);
    await initialLoad.resolve();

    expect(screen.getByText('SESIÓN PAUSADA')).toBeTruthy();
    expect(screen.getByLabelText('Reanudar sesión de lectura pausada')).toBeTruthy();
    expect(screen.getByLabelText('Detener sesión de lectura pausada')).toBeTruthy();

    const actionReload = enqueueLoad({ active: resumed });
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Reanudar sesión de lectura pausada'));
      await Promise.resolve();
    });
    await actionReload.resolve();

    expect(mockDatabase.reanudarSesionLectura).toHaveBeenCalledWith('book-a');
    expect(mockDatabase.iniciarSesionLectura).not.toHaveBeenCalled();
  });

  test('doble toque en pausar dispara una sola operación transaccional', async () => {
    const paused = createActiveSession({ paused: true });
    const pauseOperation = deferred();
    mockDatabase.pausarSesionLectura.mockImplementationOnce(() => pauseOperation.promise);
    const initialLoad = enqueueLoad({ active: createActiveSession() });
    const screen = await render(<ReadingCenterHarness book={createBook('book-a')} />);
    await initialLoad.resolve();
    const actionReload = enqueueLoad({ active: paused });

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Pausar sesión de lectura'));
      fireEvent.press(screen.getByLabelText('Pausar sesión de lectura'));
      await Promise.resolve();
    });

    expect(mockDatabase.pausarSesionLectura).toHaveBeenCalledTimes(1);

    await act(async () => {
      pauseOperation.resolve(paused);
      await Promise.resolve();
    });
    await actionReload.resolve();
  });
});
