jest.mock('axios', () => ({ get: jest.fn() }));

const axios = require('axios');
const {
  buscarLibroPorISBN,
  normalizarISBN,
  obtenerVariantesISBN,
  validarISBN13,
} = require('../src/services/isbnService');
const {
  applyISBNDiagnosticEvent,
  createISBNTrace,
  isScannerTestVariant,
} = require('../src/services/isbnDiagnostics');

const ISBN_IMPRESO = '9789878318424';
const ISBN_INCORRECTO_OBSERVADO = '9788479532536';

function googleItem(isbn, title) {
  return {
    volumeInfo: {
      title,
      industryIdentifiers: [{ type: 'ISBN_13', identifier: isbn }],
    },
  };
}

function mockCatalogs({ googleItems = [] } = {}) {
  axios.get.mockImplementation(async (url) => {
    if (url.includes('googleapis.com')) return { data: { items: googleItems } };
    if (url.endsWith('/api/books')) return { data: {} };
    if (url.endsWith('/search.json')) return { data: { docs: [] } };
    if (url.includes('mercadolibre.com')) return { data: { results: [] } };
    throw new Error(`URL inesperada: ${url}`);
  });
}

function traceFromEvent(event, attempt = 1) {
  const normalizedISBN = normalizarISBN(event.data);
  return createISBNTrace({
    attempt,
    event,
    normalizedISBN,
    variants: obtenerVariantesISBN(normalizedISBN),
    timestamp: '2026-07-25T00:00:00.000Z',
  });
}

describe('diagnóstico del pipeline ISBN', () => {
  beforeEach(() => {
    axios.get.mockReset();
  });

  test('evento correcto conserva raw, normalizado, checksum, servicio y formulario', () => {
    const trace = traceFromEvent({ type: 'ean13', data: ISBN_IMPRESO });
    const withService = applyISBNDiagnosticEvent(trace, { stage: 'service_request', isbn: ISBN_IMPRESO });
    const withForm = applyISBNDiagnosticEvent(withService, {
      stage: 'form_state',
      formISBN: ISBN_IMPRESO,
      displayedISBN: ISBN_IMPRESO,
    });

    expect(withForm.rawCameraData).toBe(ISBN_IMPRESO);
    expect(withForm.normalizedISBN).toBe(ISBN_IMPRESO);
    expect(withForm.checksum).toBe('valid');
    expect(validarISBN13(ISBN_IMPRESO)).toBe(true);
    expect(withForm.serviceISBN).toBe(ISBN_IMPRESO);
    expect(withForm.formISBN).toBe(ISBN_IMPRESO);
    expect(withForm.displayedISBN).toBe(ISBN_IMPRESO);
  });

  test('evento incorrecto reproducido fluye sin que la normalización invente otro ISBN', () => {
    const trace = traceFromEvent({ type: 'ean13', data: ISBN_INCORRECTO_OBSERVADO });
    const withService = applyISBNDiagnosticEvent(trace, {
      stage: 'service_request',
      isbn: ISBN_INCORRECTO_OBSERVADO,
    });
    const withForm = applyISBNDiagnosticEvent(withService, {
      stage: 'form_state',
      formISBN: ISBN_INCORRECTO_OBSERVADO,
      displayedISBN: ISBN_INCORRECTO_OBSERVADO,
    });

    expect(withForm.rawCameraData).toBe(ISBN_INCORRECTO_OBSERVADO);
    expect(withForm.normalizedISBN).toBe(ISBN_INCORRECTO_OBSERVADO);
    expect(withForm.checksum).toBe('valid');
    expect(validarISBN13(ISBN_INCORRECTO_OBSERVADO)).toBe(true);
    expect(withForm.serviceISBN).toBe(ISBN_INCORRECTO_OBSERVADO);
    expect(withForm.formISBN).toBe(ISBN_INCORRECTO_OBSERVADO);
    expect(withForm.displayedISBN).toBe(ISBN_INCORRECTO_OBSERVADO);
  });

  test('la instrumentación se activa únicamente para Scanner Test', () => {
    expect(isScannerTestVariant('scannertest')).toBe(true);
    expect(isScannerTestVariant('production')).toBe(false);
    expect(isScannerTestVariant('development')).toBe(false);
    expect(isScannerTestVariant('preview')).toBe(false);
    expect(isScannerTestVariant(undefined)).toBe(false);
  });

  test('activar diagnóstico no altera ISBN ni duplica consultas HTTP', async () => {
    mockCatalogs({ googleItems: [googleItem(ISBN_IMPRESO, 'Cómo ser un estoico')] });

    const withoutDiagnostics = await buscarLibroPorISBN(ISBN_IMPRESO);
    const callsWithoutDiagnostics = axios.get.mock.calls.length;

    axios.get.mockClear();
    mockCatalogs({ googleItems: [googleItem(ISBN_IMPRESO, 'Cómo ser un estoico')] });
    const events = [];
    const withDiagnostics = await buscarLibroPorISBN(ISBN_IMPRESO, {
      onDiagnostic: (event) => events.push(event),
    });
    const callsWithDiagnostics = axios.get.mock.calls.length;

    expect(withoutDiagnostics.isbn).toBe(ISBN_IMPRESO);
    expect(withDiagnostics.isbn).toBe(ISBN_IMPRESO);
    expect(callsWithDiagnostics).toBe(callsWithoutDiagnostics);
    expect(events.filter((event) => event.stage === 'service_request')).toHaveLength(1);
    expect(events).toEqual(expect.arrayContaining([
      expect.objectContaining({ stage: 'provider_request', provider: 'Google Books', requestedISBN: ISBN_IMPRESO }),
      expect.objectContaining({
        stage: 'provider_response',
        provider: 'Google Books',
        returnedISBN: ISBN_IMPRESO,
        title: 'Cómo ser un estoico',
        accepted: true,
      }),
    ]));
  });

  test('una respuesta de proveedor de otra edición queda registrada como discrepancia descartada', async () => {
    mockCatalogs({ googleItems: [googleItem(ISBN_INCORRECTO_OBSERVADO, 'Los cuatro acuerdos')] });
    const events = [];

    const resultado = await buscarLibroPorISBN(ISBN_IMPRESO, {
      onDiagnostic: (event) => events.push(event),
    });

    expect(resultado.status).toBe('not_found');
    expect(events).toEqual(expect.arrayContaining([
      expect.objectContaining({
        stage: 'provider_response',
        provider: 'Google Books',
        returnedISBN: ISBN_INCORRECTO_OBSERVADO,
        title: 'Los cuatro acuerdos',
        accepted: false,
      }),
    ]));
  });

  test('la traza de panel no contiene datos privados ni permite edición', () => {
    const trace = traceFromEvent({ type: 'ean13', data: ISBN_IMPRESO });

    expect(Object.keys(trace)).toEqual(expect.arrayContaining([
      'attempt',
      'timestamp',
      'barcodeType',
      'rawCameraData',
      'normalizedISBN',
      'checksum',
      'serviceISBN',
      'providerQueries',
      'providerResponses',
      'formISBN',
      'displayedISBN',
      'errorStage',
    ]));
    expect(trace).not.toHaveProperty('biblioteca');
    expect(trace).not.toHaveProperty('sesiones');
    expect(trace).not.toHaveProperty('token');
    expect(trace).not.toHaveProperty('rutaPrivada');
  });
});
