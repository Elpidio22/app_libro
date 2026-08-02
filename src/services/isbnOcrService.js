import { normalizarISBN, obtenerVariantesISBN } from './isbnService';
import { recognizeTextFromImage as recognizeTextFromNativeModule } from './nativeOcrModule';

export const OCR_ISBN_STATUS = Object.freeze({
  MATCH: 'match',
  DISCREPANCY: 'discrepancy',
  UNCERTAIN: 'uncertain',
  AMBIGUOUS: 'ambiguous',
  ERROR: 'error',
  CANCELED: 'canceled',
});

function textoPlano(value) {
  if (Array.isArray(value)) return value.map(textoPlano).filter(Boolean).join('\n');
  if (value === null || value === undefined) return '';
  return String(value);
}

function fuentesOCR(resultadoOCR) {
  const lineas = resultadoOCR?.lines || [];
  const bloques = (resultadoOCR?.blocks || []).flatMap((block) => [
    block?.text,
    ...(block?.lines || []),
  ]);
  return [
    resultadoOCR?.text,
    lineas.join(' '),
    lineas.join(''),
    ...lineas,
    ...bloques,
  ].filter(Boolean);
}

function candidatosDesdeTexto(texto) {
  const upper = textoPlano(texto)
    .normalize('NFKC')
    .toUpperCase()
    .replace(/[‐‑‒–—―]/g, '-');
  const candidatos = [];
  const patrones = [
    /ISBN(?:-1[03])?\s*:?\s*([0-9X][0-9X\s.-]{8,26}[0-9X])/g,
    /([0-9X][0-9X\s.-]{8,26}[0-9X])/g,
  ];

  for (const patron of patrones) {
    let match = patron.exec(upper);
    while (match) {
      candidatos.push(match[1]);
      match = patron.exec(upper);
    }
  }

  return candidatos;
}

function canonicalISBN(isbn) {
  const variantes = obtenerVariantesISBN(isbn);
  return variantes.find((variant) => variant.length === 13) || variantes[0] || isbn;
}

export function extraerISBNsDesdeOCR(resultadoOCR) {
  const encontrados = [];
  const vistos = new Set();

  for (const fuente of fuentesOCR(resultadoOCR)) {
    for (const candidato of candidatosDesdeTexto(fuente)) {
      const normalizado = normalizarISBN(candidato);
      const variantes = obtenerVariantesISBN(normalizado);
      if (!normalizado || variantes.length === 0) continue;
      const key = canonicalISBN(normalizado);
      if (vistos.has(key)) continue;
      vistos.add(key);
      encontrados.push({
        isbn: normalizado,
        variantes,
        canonical: key,
      });
    }
  }

  return encontrados;
}

export function compararISBNConOCR(barcodeIsbn, resultadoOCR) {
  const barcode = normalizarISBN(barcodeIsbn);
  const barcodeVariants = obtenerVariantesISBN(barcode);
  if (!barcode || barcodeVariants.length === 0) {
    return {
      status: OCR_ISBN_STATUS.ERROR,
      barcodeIsbn: barcode || '',
      ocrIsbns: [],
      matchedIsbn: '',
      printedIsbn: '',
      errorCode: 'INVALID_BARCODE_ISBN',
    };
  }

  const ocrIsbns = extraerISBNsDesdeOCR(resultadoOCR);
  if (ocrIsbns.length === 0) {
    return {
      status: OCR_ISBN_STATUS.UNCERTAIN,
      barcodeIsbn: barcode,
      ocrIsbns: [],
      matchedIsbn: '',
      printedIsbn: '',
    };
  }

  const matches = ocrIsbns.filter((candidate) => (
    candidate.variantes.some((variant) => barcodeVariants.includes(variant))
  ));

  if (ocrIsbns.length === 1 && matches.length === 1) {
    return {
      status: OCR_ISBN_STATUS.MATCH,
      barcodeIsbn: barcode,
      ocrIsbns: ocrIsbns.map((candidate) => candidate.isbn),
      matchedIsbn: matches[0].isbn,
      printedIsbn: matches[0].isbn,
    };
  }

  if (ocrIsbns.length === 1) {
    return {
      status: OCR_ISBN_STATUS.DISCREPANCY,
      barcodeIsbn: barcode,
      ocrIsbns: ocrIsbns.map((candidate) => candidate.isbn),
      matchedIsbn: '',
      printedIsbn: ocrIsbns[0].isbn,
    };
  }

  return {
    status: OCR_ISBN_STATUS.AMBIGUOUS,
    barcodeIsbn: barcode,
    ocrIsbns: ocrIsbns.map((candidate) => candidate.isbn),
    matchedIsbn: matches[0]?.isbn || '',
    printedIsbn: matches[0]?.isbn || ocrIsbns[0].isbn,
  };
}

function errorCode(error) {
  if (error?.name === 'AbortError' || error?.code === 'ERR_CANCELED') return OCR_ISBN_STATUS.CANCELED;
  return error?.code || 'OCR_PROCESSING_FAILED';
}

export async function validarISBNImpresoConOCR({
  barcodeIsbn,
  captureImage,
  recognizeTextFromImage = recognizeTextFromNativeModule,
  cleanupImageUri,
} = {}) {
  let imageUri = '';
  try {
    if (typeof captureImage !== 'function') {
      throw Object.assign(new Error('La cámara no permite capturar una imagen temporal.'), {
        code: 'OCR_CAPTURE_UNAVAILABLE',
      });
    }
    const photo = await captureImage();
    imageUri = photo?.uri || '';
    if (!imageUri) {
      throw Object.assign(new Error('La captura temporal no devolvió una imagen válida.'), {
        code: 'OCR_EMPTY_IMAGE',
      });
    }
    const resultadoOCR = await recognizeTextFromImage(imageUri);
    return {
      ...compararISBNConOCR(barcodeIsbn, resultadoOCR),
      imageDeleted: false,
      errorCode: '',
    };
  } catch (error) {
    return {
      status: errorCode(error) === OCR_ISBN_STATUS.CANCELED
        ? OCR_ISBN_STATUS.CANCELED
        : OCR_ISBN_STATUS.ERROR,
      barcodeIsbn: normalizarISBN(barcodeIsbn) || '',
      ocrIsbns: [],
      matchedIsbn: '',
      printedIsbn: '',
      errorCode: errorCode(error),
      errorMessage: error?.message || 'No fue posible ejecutar el OCR local.',
      imageDeleted: false,
    };
  } finally {
    if (imageUri && typeof cleanupImageUri === 'function') {
      await cleanupImageUri(imageUri);
    }
  }
}
