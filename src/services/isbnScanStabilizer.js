import { normalizarISBN, obtenerVariantesISBN } from './isbnService';

export const ISBN_SCAN_WINDOW_MS = 1200;
export const ISBN_SCAN_MIN_VALID_SAMPLES = 3;

export const ISBN_SCAN_STATUS = Object.freeze({
  SCANNING: 'scanning',
  COLLECTING: 'collecting',
  UNSTABLE: 'unstable',
  CANDIDATE: 'candidate',
});

export function classifyBarcodeSample(event, timestamp = Date.now()) {
  const type = String(event?.type || '');
  const raw = String(event?.data ?? '');
  const normalized = normalizarISBN(raw);
  const variants = normalized ? obtenerVariantesISBN(normalized) : [];
  const isISBN = Boolean(normalized && variants.length > 0);

  let reason = '';
  if (!raw) reason = 'empty';
  else if (!normalized) reason = 'format';
  else if (variants.length === 0) reason = normalized.length === 13 ? 'prefix_or_checksum' : 'checksum';

  return {
    timestamp,
    type,
    raw,
    normalized,
    variants,
    isISBN,
    reason,
  };
}

export function pruneScanSamples(samples, now = Date.now(), windowMs = ISBN_SCAN_WINDOW_MS) {
  return samples.filter((sample) => now - sample.timestamp <= windowMs);
}

export function evaluateScanSamples(samples, {
  now = Date.now(),
  windowMs = ISBN_SCAN_WINDOW_MS,
  minValidSamples = ISBN_SCAN_MIN_VALID_SAMPLES,
} = {}) {
  const windowSamples = pruneScanSamples(samples, now, windowMs);
  const validSamples = windowSamples.filter((sample) => sample.isISBN);
  const counts = validSamples.reduce((map, sample) => {
    map.set(sample.normalized, (map.get(sample.normalized) || 0) + 1);
    return map;
  }, new Map());
  const candidates = [...counts.entries()].map(([isbn, count]) => ({ isbn, count }));

  if (candidates.length > 1) {
    return {
      status: ISBN_SCAN_STATUS.UNSTABLE,
      samples: windowSamples,
      validSamples,
      candidates,
      candidateIsbn: '',
    };
  }

  const candidate = candidates[0];
  if (candidate?.count >= minValidSamples) {
    return {
      status: ISBN_SCAN_STATUS.CANDIDATE,
      samples: windowSamples,
      validSamples,
      candidates,
      candidateIsbn: candidate.isbn,
    };
  }

  return {
    status: validSamples.length > 0 ? ISBN_SCAN_STATUS.COLLECTING : ISBN_SCAN_STATUS.SCANNING,
    samples: windowSamples,
    validSamples,
    candidates,
    candidateIsbn: '',
  };
}

export function addScanSample(samples, event, timestamp = Date.now(), options = {}) {
  const sample = classifyBarcodeSample(event, timestamp);
  const decision = evaluateScanSamples([...samples, sample], { ...options, now: timestamp });
  return { sample, decision };
}
