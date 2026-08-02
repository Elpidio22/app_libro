import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import AltaLibroScreen from '../src/app/scanner';
import * as database from '../src/database';
import * as isbnService from '../src/services/isbnService';
import * as isbnOcrService from '../src/services/isbnOcrService';

let mockCameraProps = null;
let mockTakePictureAsync = null;
let mockOcrResult = null;

const OCR_STATUS = {
  MATCH: 'match',
  DISCREPANCY: 'discrepancy',
  UNCERTAIN: 'uncertain',
  AMBIGUOUS: 'ambiguous',
  ERROR: 'error',
  CANCELED: 'canceled',
};

jest.mock('expo-router', () => ({
  useFocusEffect: (callback) => require('react').useEffect(() => callback(), [callback]),
}));

jest.mock('expo-constants', () => ({
  expoConfig: { extra: { appVariant: 'scannertest' } },
}));

jest.mock('expo-camera', () => {
  const React = require('react');
  const ReactNative = require('react-native');
  return {
    CameraView: React.forwardRef((props, ref) => {
      mockCameraProps = props;
      React.useImperativeHandle(ref, () => ({
        takePictureAsync: mockTakePictureAsync,
      }));
      return React.createElement(ReactNative.View, { testID: 'camera-view' });
    }),
    useCameraPermissions: () => [{ granted: true }, jest.fn(async () => ({ granted: true }))],
  };
});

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

jest.mock('../src/services/isbnOcrService', () => ({
  OCR_ISBN_STATUS: {
    MATCH: 'match',
    DISCREPANCY: 'discrepancy',
    UNCERTAIN: 'uncertain',
    AMBIGUOUS: 'ambiguous',
    ERROR: 'error',
    CANCELED: 'canceled',
  },
  validarISBNImpresoConOCR: jest.fn(async ({ captureImage, cleanupImageUri }) => {
    const photo = await captureImage();
    await cleanupImageUri(photo.uri);
    return mockOcrResult;
  }),
}));

function deferred() {
  let resolve;
  const promise = new Promise((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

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

async function emitStableBarcode(data = '9789878318424') {
  await emitBarcode(data);
  await emitBarcode(data);
  await emitBarcode(data);
}

describe('AltaLibroScreen OCR validation flow', () => {
  beforeEach(() => {
    mockCameraProps = null;
    mockTakePictureAsync = jest.fn(async () => ({ uri: 'file://cache/ocr-isbn.jpg' }));
    mockOcrResult = {
      status: OCR_STATUS.MATCH,
      barcodeIsbn: '9789878318424',
      ocrIsbns: ['9789878318424'],
      matchedIsbn: '9789878318424',
      printedIsbn: '9789878318424',
      errorCode: '',
    };
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    database.obtenerLibroPorISBN.mockResolvedValue(null);
    isbnService.buscarLibroPorISBN.mockResolvedValue({
      status: 'found',
      isbn: '9789878318424',
      variantes: ['9789878318424'],
      data: { titulo: 'Libro verificado', autor: '', paginas_totales: '', portada_url: null },
      fuentes: ['Google Books'],
      errores: [],
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('no ejecuta OCR con una sola lectura inestable', async () => {
    await openScanner();

    await emitBarcode('9789878318424');

    expect(isbnOcrService.validarISBNImpresoConOCR).not.toHaveBeenCalled();
    expect(mockTakePictureAsync).not.toHaveBeenCalled();
    expect(isbnService.buscarLibroPorISBN).not.toHaveBeenCalled();
  });

  test('ejecuta OCR una sola vez despues del candidato estabilizado y no busca automaticamente', async () => {
    const screen = await openScanner();

    await emitStableBarcode();

    await waitFor(() => expect(isbnOcrService.validarISBNImpresoConOCR).toHaveBeenCalledTimes(1));
    expect(mockTakePictureAsync).toHaveBeenCalledTimes(1);
    expect(screen.getByText('ISBN verificado')).toBeTruthy();
    expect(isbnService.buscarLibroPorISBN).not.toHaveBeenCalled();
  });

  test('bloquea nuevas lecturas mientras OCR esta en curso', async () => {
    const pending = deferred();
    isbnOcrService.validarISBNImpresoConOCR.mockImplementationOnce(() => pending.promise);
    await openScanner();

    await emitBarcode('9789878318424');
    await emitBarcode('9789878318424');
    await act(async () => {
      mockCameraProps.onBarcodeScanned({ type: 'ean13', data: '9789878318424' });
      mockCameraProps.onBarcodeScanned({ type: 'ean13', data: '9788879532136' });
      await Promise.resolve();
    });

    expect(isbnOcrService.validarISBNImpresoConOCR).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve(mockOcrResult);
      await pending.promise;
    });
  });

  test('MATCH requiere confirmacion explicita antes de consultar proveedores', async () => {
    const screen = await openScanner();

    await emitStableBarcode();
    expect(isbnService.buscarLibroPorISBN).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Buscar este ISBN 9789878318424'));
      await Promise.resolve();
    });

    await waitFor(() => expect(isbnService.buscarLibroPorISBN).toHaveBeenCalledWith(
      '9789878318424',
      expect.objectContaining({ signal: expect.any(Object), onDiagnostic: expect.any(Function) })
    ));
  });

  test('DISCREPANCY muestra el ISBN impreso y permite usarlo explicitamente', async () => {
    mockOcrResult = {
      status: OCR_STATUS.DISCREPANCY,
      barcodeIsbn: '9789878318424',
      ocrIsbns: ['9788879532136'],
      matchedIsbn: '',
      printedIsbn: '9788879532136',
      errorCode: '',
    };
    const screen = await openScanner();

    await emitStableBarcode();

    expect(screen.getByText(/9788879532136/)).toBeTruthy();
    expect(isbnService.buscarLibroPorISBN).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Buscar ISBN impreso 9788879532136'));
      await Promise.resolve();
    });

    await waitFor(() => expect(isbnService.buscarLibroPorISBN).toHaveBeenCalledWith(
      '9788879532136',
      expect.objectContaining({ signal: expect.any(Object), onDiagnostic: expect.any(Function) })
    ));
  });

  test('UNCERTAIN conserva el ISBN escaneado al pasar a correccion manual', async () => {
    mockOcrResult = {
      status: OCR_STATUS.UNCERTAIN,
      barcodeIsbn: '9789878318424',
      ocrIsbns: [],
      matchedIsbn: '',
      printedIsbn: '',
      errorCode: '',
    };
    const screen = await openScanner();

    await emitStableBarcode();
    await act(async () => {
      fireEvent.press(screen.getByText('CORREGIR MANUALMENTE'));
      await Promise.resolve();
    });

    expect(screen.getByDisplayValue('9789878318424')).toBeTruthy();
    expect(isbnService.buscarLibroPorISBN).not.toHaveBeenCalled();
  });
});
