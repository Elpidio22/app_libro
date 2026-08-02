import {
  compararISBNConOCR,
  extraerISBNsDesdeOCR,
  OCR_ISBN_STATUS,
  validarISBNImpresoConOCR,
} from '../src/services/isbnOcrService';

jest.mock('../src/services/nativeOcrModule', () => ({
  recognizeTextFromImage: jest.fn(async () => ({ text: '', lines: [], blocks: [] })),
}));

describe('isbnOcrService extraction', () => {
  test('extrae ISBN sin separadores', () => {
    expect(extraerISBNsDesdeOCR({ text: 'ISBN 9789878318424' }).map((item) => item.isbn))
      .toEqual(['9789878318424']);
  });

  test('extrae ISBN con espacios', () => {
    expect(extraerISBNsDesdeOCR({ text: 'ISBN 978 987 8318424' }).map((item) => item.isbn))
      .toEqual(['9789878318424']);
  });

  test('extrae ISBN con guiones', () => {
    expect(extraerISBNsDesdeOCR({ text: 'ISBN 978-987-8318-42-4' }).map((item) => item.isbn))
      .toEqual(['9789878318424']);
  });

  test('extrae ISBN con texto antes y despues', () => {
    expect(extraerISBNsDesdeOCR({
      text: 'Coleccion Biblioteca Contemporanea\nISBN 9789878318424\nImpreso en Argentina',
    }).map((item) => item.isbn)).toEqual(['9789878318424']);
  });

  test('extrae ISBN partido por lineas', () => {
    expect(extraerISBNsDesdeOCR({
      lines: ['ISBN 978', '9878318424'],
    }).map((item) => item.isbn)).toEqual(['9789878318424']);
  });

  test('descarta checksum invalido', () => {
    expect(extraerISBNsDesdeOCR({ text: 'ISBN 9789878318425' })).toEqual([]);
  });

  test('descarta EAN no bibliografico aunque parezca codigo valido', () => {
    expect(extraerISBNsDesdeOCR({ text: 'EAN 4006381333931' })).toEqual([]);
  });

  test('devuelve lista vacia sin candidatos', () => {
    expect(extraerISBNsDesdeOCR({ text: 'Sin numeros visibles' })).toEqual([]);
  });

  test('deduplica candidatos repetidos equivalentes', () => {
    expect(extraerISBNsDesdeOCR({
      text: 'ISBN 9789878318424\nISBN 978-987-8318-42-4',
    }).map((item) => item.isbn)).toEqual(['9789878318424']);
  });

  test('mantiene varios candidatos diferentes como evidencia ambigua', () => {
    expect(extraerISBNsDesdeOCR({
      text: 'ISBN 9789878318424\nISBN 9788879532136',
    }).map((item) => item.isbn)).toEqual(['9789878318424', '9788879532136']);
  });
});

describe('isbnOcrService comparison', () => {
  test('MATCH cuando barcode y OCR son equivalentes', () => {
    expect(compararISBNConOCR('9789878318424', { text: 'ISBN 978-987-8318-42-4' }))
      .toEqual(expect.objectContaining({
        status: OCR_ISBN_STATUS.MATCH,
        barcodeIsbn: '9789878318424',
        matchedIsbn: '9789878318424',
      }));
  });

  test('DISCREPANCY cuando OCR lee un ISBN valido diferente', () => {
    expect(compararISBNConOCR('9789878318424', { text: 'ISBN 9788879532136' }))
      .toEqual(expect.objectContaining({
        status: OCR_ISBN_STATUS.DISCREPANCY,
        barcodeIsbn: '9789878318424',
        printedIsbn: '9788879532136',
      }));
  });

  test('UNCERTAIN cuando OCR no encuentra ISBN', () => {
    expect(compararISBNConOCR('9789878318424', { text: 'Contratapa borrosa' }))
      .toEqual(expect.objectContaining({ status: OCR_ISBN_STATUS.UNCERTAIN }));
  });

  test('AMBIGUOUS cuando OCR encuentra varios ISBN diferentes', () => {
    expect(compararISBNConOCR('9789878318424', {
      text: 'ISBN 9789878318424\nCatalogo 9788879532136',
    })).toEqual(expect.objectContaining({
      status: OCR_ISBN_STATUS.AMBIGUOUS,
      ocrIsbns: ['9789878318424', '9788879532136'],
    }));
  });

  test('ERROR cuando el barcode no es ISBN valido', () => {
    expect(compararISBNConOCR('4006381333931', { text: 'ISBN 9789878318424' }))
      .toEqual(expect.objectContaining({
        status: OCR_ISBN_STATUS.ERROR,
        errorCode: 'INVALID_BARCODE_ISBN',
      }));
  });
});

describe('isbnOcrService image lifecycle', () => {
  test('captura, reconoce y elimina imagen temporal en exito', async () => {
    const cleanup = jest.fn(async () => undefined);
    const result = await validarISBNImpresoConOCR({
      barcodeIsbn: '9789878318424',
      captureImage: jest.fn(async () => ({ uri: 'file://cache/ocr.jpg' })),
      recognizeTextFromImage: jest.fn(async () => ({ text: 'ISBN 9789878318424' })),
      cleanupImageUri: cleanup,
    });

    expect(result.status).toBe(OCR_ISBN_STATUS.MATCH);
    expect(cleanup).toHaveBeenCalledWith('file://cache/ocr.jpg');
  });

  test('elimina imagen temporal si falla el OCR nativo', async () => {
    const cleanup = jest.fn(async () => undefined);
    const result = await validarISBNImpresoConOCR({
      barcodeIsbn: '9789878318424',
      captureImage: jest.fn(async () => ({ uri: 'file://cache/ocr-error.jpg' })),
      recognizeTextFromImage: jest.fn(async () => {
        const error = new Error('storage unavailable');
        error.code = 'OCR_PROCESSING_FAILED';
        throw error;
      }),
      cleanupImageUri: cleanup,
    });

    expect(result.status).toBe(OCR_ISBN_STATUS.ERROR);
    expect(result.errorCode).toBe('OCR_PROCESSING_FAILED');
    expect(cleanup).toHaveBeenCalledWith('file://cache/ocr-error.jpg');
  });

  test('informa error si la camara no permite capturar', async () => {
    const result = await validarISBNImpresoConOCR({
      barcodeIsbn: '9789878318424',
      captureImage: null,
      recognizeTextFromImage: jest.fn(),
      cleanupImageUri: jest.fn(),
    });

    expect(result).toEqual(expect.objectContaining({
      status: OCR_ISBN_STATUS.ERROR,
      errorCode: 'OCR_CAPTURE_UNAVAILABLE',
    }));
  });

  test('resultado determinista para el mismo OCR', () => {
    const input = { text: 'ISBN 978-987-8318-42-4' };
    expect(compararISBNConOCR('9789878318424', input)).toEqual(compararISBNConOCR('9789878318424', input));
  });
});
