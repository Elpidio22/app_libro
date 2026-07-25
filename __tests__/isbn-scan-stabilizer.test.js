import {
  addScanSample,
  classifyBarcodeSample,
  evaluateScanSamples,
  ISBN_SCAN_STATUS,
} from '../src/services/isbnScanStabilizer';

describe('isbnScanStabilizer', () => {
  test('rechaza EAN-13 no bibliográfico aunque tenga longitud y checksum válidos', () => {
    const sample = classifyBarcodeSample({ type: 'ean13', data: '4006381333931' }, 1000);

    expect(sample.isISBN).toBe(false);
    expect(sample.normalized).toBe('4006381333931');
    expect(sample.reason).toBe('prefix_or_checksum');
  });

  test('una lectura ISBN válida solo inicia recolección y no produce candidato', () => {
    const { decision } = addScanSample([], { type: 'ean13', data: '9789878318424' }, 1000);

    expect(decision.status).toBe(ISBN_SCAN_STATUS.COLLECTING);
    expect(decision.candidateIsbn).toBe('');
    expect(decision.validSamples).toHaveLength(1);
  });

  test('tres lecturas iguales dentro de la ventana producen candidato estable', () => {
    let samples = [];
    let decision;

    ({ decision } = addScanSample(samples, { type: 'ean13', data: '9789878318424' }, 1000));
    samples = decision.samples;
    ({ decision } = addScanSample(samples, { type: 'ean13', data: '9789878318424' }, 1300));
    samples = decision.samples;
    ({ decision } = addScanSample(samples, { type: 'ean13', data: '9789878318424' }, 1600));

    expect(decision.status).toBe(ISBN_SCAN_STATUS.CANDIDATE);
    expect(decision.candidateIsbn).toBe('9789878318424');
    expect(decision.candidates).toEqual([{ isbn: '9789878318424', count: 3 }]);
  });

  test('lecturas ISBN válidas pero contradictorias pausarán la búsqueda como inestable', () => {
    const first = addScanSample([], { type: 'ean13', data: '9788879532136' }, 1000);
    const second = addScanSample(first.decision.samples, { type: 'ean13', data: '9788479532536' }, 1200);

    expect(second.decision.status).toBe(ISBN_SCAN_STATUS.UNSTABLE);
    expect(second.decision.candidateIsbn).toBe('');
    expect(second.decision.candidates.map((candidate) => candidate.isbn)).toEqual([
      '9788879532136',
      '9788479532536',
    ]);
  });

  test('las muestras viejas salen de la ventana temporal', () => {
    const oldSample = classifyBarcodeSample({ type: 'ean13', data: '9788879532136' }, 1000);
    const currentSample = classifyBarcodeSample({ type: 'ean13', data: '9789878318424' }, 2500);
    const decision = evaluateScanSamples([oldSample, currentSample], { now: 2500 });

    expect(decision.status).toBe(ISBN_SCAN_STATUS.COLLECTING);
    expect(decision.samples).toHaveLength(1);
    expect(decision.samples[0].normalized).toBe('9789878318424');
  });
});
