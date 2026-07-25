import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import AltaLibroScreen from '../src/app/scanner';
import * as database from '../src/database';
import * as isbnService from '../src/services/isbnService';

let mockCameraProps = null;

jest.mock('expo-router', () => ({
  useFocusEffect: (callback) => require('react').useEffect(() => callback(), [callback]),
}));

jest.mock('expo-constants', () => ({
  expoConfig: { extra: { appVariant: 'scannertest' } },
}));

jest.mock('expo-camera', () => ({
  CameraView: (props) => {
    const React = require('react');
    const ReactNative = require('react-native');
    mockCameraProps = props;
    return React.createElement(ReactNative.View, { testID: 'camera-view' });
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
      titulo: tituloFallback,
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

jest.mock('../src/services/isbnService', () => {
  const actual = jest.requireActual('../src/services/isbnService');
  return {
    ...actual,
    buscarLibroPorISBN: jest.fn(),
  };
});

async function openScanner() {
  const screen = await render(<AltaLibroScreen />);
  await act(async () => {
    fireEvent.press(screen.getByText('Escanear'));
    await Promise.resolve();
  });
  return screen;
}

async function emitBarcode(data, type = 'ean13') {
  await act(async () => {
    mockCameraProps.onBarcodeScanned({ type, data });
    await Promise.resolve();
  });
}

describe('AltaLibroScreen ISBN scan mitigation', () => {
  beforeEach(() => {
    mockCameraProps = null;
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    database.obtenerLibroPorISBN.mockResolvedValue(null);
    isbnService.buscarLibroPorISBN.mockResolvedValue({
      status: 'found',
      isbn: '9789878318424',
      variantes: ['9789878318424'],
      data: {
        titulo: 'Cómo ser un estoico',
        autor: 'Massimo Pigliucci',
        paginas_totales: '320',
        portada_url: null,
      },
      fuentes: ['google_books'],
      errores: [],
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('no consulta proveedores con una sola lectura válida', async () => {
    const screen = await openScanner();

    await emitBarcode('9789878318424');

    expect(screen.queryByText('ISBN detectado')).toBeNull();
    expect(isbnService.buscarLibroPorISBN).not.toHaveBeenCalled();
    expect(screen.getByText(/Recolectando lecturas ISBN 9789878318424/)).toBeTruthy();
  });

  test('tres lecturas iguales muestran candidato y esperan confirmación explícita', async () => {
    const screen = await openScanner();

    await emitBarcode('9789878318424');
    await emitBarcode('9789878318424');
    await emitBarcode('9789878318424');

    expect(screen.getByText('ISBN detectado')).toBeTruthy();
    expect(screen.getByText('9789878318424')).toBeTruthy();
    expect(isbnService.buscarLibroPorISBN).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Buscar este ISBN 9789878318424'));
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(isbnService.buscarLibroPorISBN).toHaveBeenCalledTimes(1);
      expect(isbnService.buscarLibroPorISBN).toHaveBeenCalledWith(
        '9789878318424',
        expect.objectContaining({ signal: expect.any(Object), onDiagnostic: expect.any(Function) })
      );
    });
    await waitFor(() => expect(screen.getByDisplayValue('9789878318424')).toBeTruthy());
  });

  test('lecturas contradictorias no consultan proveedores y ofrecen reintento o carga manual', async () => {
    const screen = await openScanner();

    await emitBarcode('9788879532136');
    await emitBarcode('9788479532536');

    expect(screen.getByText('Lectura contradictoria')).toBeTruthy();
    expect(screen.getByText('VOLVER A ESCANEAR')).toBeTruthy();
    expect(screen.getByText('INGRESAR MANUALMENTE')).toBeTruthy();
    expect(isbnService.buscarLibroPorISBN).not.toHaveBeenCalled();
  });

  test('doble pulsación sobre Buscar este ISBN dispara una sola consulta', async () => {
    const screen = await openScanner();
    let resolver;
    isbnService.buscarLibroPorISBN.mockImplementationOnce(() => new Promise((resolve) => {
      resolver = resolve;
    }));

    await emitBarcode('9789878318424');
    await emitBarcode('9789878318424');
    await emitBarcode('9789878318424');

    await act(async () => {
      const button = screen.getByLabelText('Buscar este ISBN 9789878318424');
      fireEvent.press(button);
      fireEvent.press(button);
      await Promise.resolve();
    });

    expect(isbnService.buscarLibroPorISBN).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolver({
        status: 'found',
        isbn: '9789878318424',
        data: { titulo: 'Cómo ser un estoico', autor: '', paginas_totales: '', portada_url: null },
        fuentes: ['google_books'],
        errores: [],
      });
      await Promise.resolve();
    });
  });
});
