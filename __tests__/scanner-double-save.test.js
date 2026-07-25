import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import AltaLibroScreen from '../src/app/scanner';
import * as database from '../src/database';
import * as imagePicker from 'expo-image-picker';
import * as portadas from '../src/portadas';

jest.mock('expo-router', () => ({
  useFocusEffect: (callback) => require('react').useEffect(() => callback(), [callback]),
}));

jest.mock('expo-constants', () => ({
  expoConfig: { extra: { appVariant: 'development' } },
}));

jest.mock('expo-camera', () => ({
  CameraView: (props) => {
    const React = require('react');
    const ReactNative = require('react-native');
    return React.createElement(ReactNative.View, props);
  },
  useCameraPermissions: () => [{ granted: true }, jest.fn(async () => ({ granted: true }))],
}));

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
}));

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light' },
}));

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, ...props }) => {
    const React = require('react');
    const ReactNative = require('react-native');
    return React.createElement(ReactNative.View, props, children);
  },
}));

jest.mock('@expo/vector-icons', () => ({
  Ionicons: ({ name }) => {
    const React = require('react');
    const ReactNative = require('react-native');
    return React.createElement(ReactNative.Text, null, name);
  },
}));

jest.mock('../src/hooks/useKeyboardAwareScroll', () => ({
  useKeyboardAwareScroll: () => ({
    scrollRef: { current: null },
    keyboardHeight: 0,
    onInputFocus: jest.fn(),
    onScroll: jest.fn(),
  }),
}));

jest.mock('../src/services/isbnService', () => ({
  buscarLibroPorISBN: jest.fn(),
  normalizarISBN: jest.fn((value) => String(value || '').replace(/[^0-9Xx]/g, '').toUpperCase()),
  obtenerVariantesISBN: jest.fn((isbn) => {
    const value = String(isbn || '');
    if (value === '9780306406157' || value === '9789871093157') return [value];
    return [];
  }),
}));

jest.mock('../src/portadas', () => {
  class PortadaError extends Error {
    constructor(codigo, message) {
      super(message);
      this.codigo = codigo;
    }
  }
  return {
    descartarPortadaTemporal: jest.fn(),
    obtenerFeedbackPortada: jest.fn((error, tituloFallback = 'No se pudo guardar la portada') => ({
      titulo: error?.codigo === 'TEMPORAL_NO_ENCONTRADO' ? 'La portada ya no está disponible' : tituloFallback,
      mensaje: error?.message || 'Error de portada',
    })),
    optimizarYGuardarPortada: jest.fn(async () => 'file://cache/portadas-temporales/portada-temporal-test.jpg'),
    pegarPortadaDesdePortapapeles: jest.fn(async () => null),
    PortadaError,
  };
});

jest.mock('../src/database', () => ({
  insertarLibro: jest.fn(),
  obtenerLibroPorISBN: jest.fn(async () => null),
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

async function openManualScreen() {
  const screen = await render(<AltaLibroScreen />);
  await act(async () => {
    fireEvent.press(screen.getByText('Carga manual'));
    await Promise.resolve();
  });
  return screen;
}

async function fillBook(screen, {
  titulo = 'Libro sintético',
  autor = 'Autora sintética',
  paginas = '145',
  isbn = '',
} = {}) {
  await act(async () => {
    if (isbn) fireEvent.changeText(screen.getByPlaceholderText(/978/), isbn);
    fireEvent.changeText(screen.getByPlaceholderText(/Título/i), titulo);
    fireEvent.changeText(screen.getByPlaceholderText(/Autor/i), autor);
    fireEvent.changeText(screen.getByPlaceholderText(/Cantidad/i), paginas);
    await Promise.resolve();
  });
}

async function pressSave(screen, times = 1) {
  await act(async () => {
    for (let index = 0; index < times; index += 1) {
      fireEvent.press(screen.getByLabelText('GUARDAR LIBRO'));
    }
    await Promise.resolve();
  });
}

function mockInsertWithRows({ rows, pending = null, fail = null } = {}) {
  database.insertarLibro.mockImplementationOnce(async (book) => {
    if (pending) await pending.promise;
    if (fail) throw fail;
    const row = { id: rows.length + 1, uuid: `book-test-${rows.length + 1}`, ...book };
    rows.push(row);
    return row.id;
  });
}

describe('AltaLibroScreen double save guard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('dos pulsaciones inmediatas crean una sola fila para un libro manual sin ISBN', async () => {
    const rows = [];
    const pending = deferred();
    mockInsertWithRows({ rows, pending });
    const screen = await openManualScreen();
    await fillBook(screen, { titulo: 'Manual sin ISBN', isbn: '' });

    await pressSave(screen, 2);
    expect(database.insertarLibro).toHaveBeenCalledTimes(1);
    expect(rows).toHaveLength(0);

    await act(async () => {
      pending.resolve();
      await pending.promise;
      await Promise.resolve();
    });

    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual(expect.objectContaining({
      titulo: 'Manual sin ISBN',
      autor: 'Autora sintética',
      isbn: null,
      pagina_actual: 0,
      estado: 'quiero leer',
    }));
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(Alert.alert).toHaveBeenCalledWith('Libro guardado', 'El libro fue añadido a tu biblioteca.', expect.any(Array));
  });

  test('tres pulsaciones inmediatas con ISBN producen una sola inserción y conservan el ISBN', async () => {
    const rows = [];
    const pending = deferred();
    mockInsertWithRows({ rows, pending });
    const screen = await openManualScreen();
    await fillBook(screen, { titulo: 'Manual con ISBN', isbn: '9780306406157' });

    await pressSave(screen, 3);
    expect(database.insertarLibro).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve();
      await pending.promise;
      await Promise.resolve();
    });

    expect(rows).toHaveLength(1);
    expect(rows[0].isbn).toBe('9780306406157');
    expect(Alert.alert).toHaveBeenCalledTimes(1);
  });

  test('la portada temporal seleccionada no dispara guardados ni confirmaciones duplicadas', async () => {
    const rows = [];
    const pending = deferred();
    mockInsertWithRows({ rows, pending });
    imagePicker.launchImageLibraryAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file://fixture/cover.jpg' }],
    });
    const screen = await openManualScreen();
    await fillBook(screen, { titulo: 'Libro con portada' });

    await act(async () => {
      fireEvent.press(screen.getByText('GALERÍA'));
      await Promise.resolve();
    });
    await pressSave(screen, 2);

    expect(portadas.optimizarYGuardarPortada).toHaveBeenCalledTimes(1);
    expect(database.insertarLibro).toHaveBeenCalledTimes(1);
    expect(database.insertarLibro).toHaveBeenCalledWith(expect.objectContaining({
      portada_url: 'file://cache/portadas-temporales/portada-temporal-test.jpg',
    }));

    await act(async () => {
      pending.resolve();
      await pending.promise;
      await Promise.resolve();
    });
    expect(rows).toHaveLength(1);
  });

  test('la validación fallida no inserta, muestra un solo mensaje y libera el lock para reintentar', async () => {
    const rows = [];
    const screen = await openManualScreen();
    await pressSave(screen, 2);

    expect(database.insertarLibro).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(Alert.alert).toHaveBeenCalledWith('Falta el título', 'El título es obligatorio.');

    mockInsertWithRows({ rows });
    await fillBook(screen, { titulo: 'Reintento válido' });
    await pressSave(screen);

    expect(database.insertarLibro).toHaveBeenCalledTimes(1);
    expect(rows).toHaveLength(1);
  });

  test('un ISBN duplicado mantiene el comportamiento actual sin duplicar alertas y permite reintentar', async () => {
    const rows = [];
    database.insertarLibro
      .mockRejectedValueOnce(new Error('UNIQUE constraint failed: mis_libros.isbn'))
      .mockImplementationOnce(async (book) => {
        const row = { id: 1, uuid: 'book-retry-1', ...book };
        rows.push(row);
        return row.id;
      });
    const screen = await openManualScreen();
    await fillBook(screen, { titulo: 'ISBN duplicado', isbn: '9780306406157' });

    await pressSave(screen, 2);
    await act(async () => {
      await Promise.resolve();
    });

    expect(database.insertarLibro).toHaveBeenCalledTimes(1);
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(Alert.alert).toHaveBeenCalledWith('No se pudo guardar', 'Ese ISBN ya existe en tu biblioteca.');

    await pressSave(screen);
    expect(database.insertarLibro).toHaveBeenCalledTimes(2);
    expect(rows).toHaveLength(1);
  });

  test('un fallo SQLite no duplica operaciones y libera el lock para un intento posterior', async () => {
    const rows = [];
    database.insertarLibro
      .mockRejectedValueOnce(new Error('fallo SQLite sintético'))
      .mockImplementationOnce(async (book) => {
        const row = { id: 1, uuid: 'book-after-sqlite-failure', ...book };
        rows.push(row);
        return row.id;
      });
    const screen = await openManualScreen();
    await fillBook(screen, { titulo: 'Fallo SQLite' });

    await pressSave(screen, 3);
    await act(async () => {
      await Promise.resolve();
    });

    expect(database.insertarLibro).toHaveBeenCalledTimes(1);
    expect(Alert.alert).toHaveBeenCalledWith('No se pudo guardar', 'fallo SQLite sintético');
    expect(rows).toHaveLength(0);

    await pressSave(screen);
    expect(database.insertarLibro).toHaveBeenCalledTimes(2);
    expect(rows).toHaveLength(1);
  });

  test('un fallo de portada no se duplica y deja disponible un reintento válido', async () => {
    const rows = [];
    database.insertarLibro
      .mockRejectedValueOnce(new portadas.PortadaError('TEMPORAL_NO_ENCONTRADO', 'Portada temporal ausente'))
      .mockImplementationOnce(async (book) => {
        const row = { id: 1, uuid: 'book-after-cover-failure', ...book };
        rows.push(row);
        return row.id;
      });
    const screen = await openManualScreen();
    await fillBook(screen, { titulo: 'Fallo portada' });

    await pressSave(screen, 2);
    await act(async () => {
      await Promise.resolve();
    });

    expect(database.insertarLibro).toHaveBeenCalledTimes(1);
    expect(Alert.alert).toHaveBeenCalledWith('La portada ya no está disponible', 'Portada temporal ausente');

    await pressSave(screen);
    expect(database.insertarLibro).toHaveBeenCalledTimes(2);
    expect(rows).toHaveLength(1);
  });

  test('desmontar y montar una instancia nueva no comparte el lock anterior', async () => {
    const rows = [];
    const pending = deferred();
    mockInsertWithRows({ rows, pending });
    const first = await openManualScreen();
    await fillBook(first, { titulo: 'Instancia vieja' });
    await pressSave(first, 2);
    await first.unmount();

    mockInsertWithRows({ rows });
    const second = await openManualScreen();
    await fillBook(second, { titulo: 'Instancia nueva' });
    await pressSave(second);

    expect(database.insertarLibro).toHaveBeenCalledTimes(2);
    expect(rows).toHaveLength(1);
    expect(rows[0].titulo).toBe('Instancia nueva');

    await act(async () => {
      pending.resolve();
      await pending.promise;
      await Promise.resolve();
    });
    expect(rows).toHaveLength(2);
  });
});
