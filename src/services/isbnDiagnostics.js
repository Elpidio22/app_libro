export const SCANNER_TEST_VARIANT = 'scannertest';

export function isScannerTestVariant(value) {
  return value === SCANNER_TEST_VARIANT;
}

export function createISBNTrace({
  attempt,
  event,
  normalizedISBN,
  variants = [],
  timestamp = new Date().toISOString(),
}) {
  const rawCameraData = String(event?.data ?? '');
  const barcodeType = String(event?.type ?? '');
  const normalized = normalizedISBN || '';
  const checksum = normalized && variants.length > 0 ? 'valid' : 'invalid';

  return {
    attempt,
    timestamp,
    barcodeType,
    rawCameraData,
    normalizedISBN: normalized,
    checksum,
    serviceISBN: '',
    scanState: '',
    candidates: [],
    confirmedISBN: '',
    providerQueries: [],
    providerResponses: [],
    formISBN: '',
    displayedISBN: normalized || rawCameraData,
    errorStage: '',
  };
}

export function createProviderDiagnostic({ stage, provider, requestedISBN, returnedISBN, title, accepted, error }) {
  return {
    stage,
    provider: provider || '',
    requestedISBN: requestedISBN || '',
    returnedISBN: returnedISBN || '',
    title: title || '',
    accepted: Boolean(accepted),
    error: error || '',
  };
}

export function applyISBNDiagnosticEvent(trace, event) {
  if (!trace || !event) return trace;

  if (event.stage === 'service_request') {
    return { ...trace, serviceISBN: event.isbn || trace.serviceISBN };
  }

  if (event.stage === 'scan_state') {
    return {
      ...trace,
      scanState: event.scanState || trace.scanState,
      candidates: event.candidates || trace.candidates,
      displayedISBN: event.displayedISBN || trace.displayedISBN,
    };
  }

  if (event.stage === 'confirmed_isbn') {
    return {
      ...trace,
      confirmedISBN: event.isbn || trace.confirmedISBN,
      displayedISBN: event.isbn || trace.displayedISBN,
    };
  }

  if (event.stage === 'provider_request') {
    return {
      ...trace,
      providerQueries: [
        ...trace.providerQueries,
        { provider: event.provider || '', isbn: event.requestedISBN || '' },
      ],
    };
  }

  if (event.stage === 'provider_response') {
    return {
      ...trace,
      providerResponses: [
        ...trace.providerResponses,
        {
          provider: event.provider || '',
          requestedISBN: event.requestedISBN || '',
          returnedISBN: event.returnedISBN || '',
          title: event.title || '',
          accepted: Boolean(event.accepted),
        },
      ],
    };
  }

  if (event.stage === 'form_state') {
    return {
      ...trace,
      formISBN: event.formISBN || trace.formISBN,
      displayedISBN: event.displayedISBN || event.formISBN || trace.displayedISBN,
    };
  }

  if (event.stage === 'error') {
    return { ...trace, errorStage: event.error || event.errorStage || trace.errorStage };
  }

  return trace;
}

export function summarizeTrace(trace) {
  if (!trace) return [];
  const providerResponses = trace.providerResponses
    .map((response) => `${response.provider}: ${response.returnedISBN || 'sin ISBN'} · ${response.title || 'sin título'}${response.accepted ? ' · aceptado' : ' · descartado'}`);

  return [
    `Intento ${trace.attempt} · ${trace.timestamp}`,
    `Tipo: ${trace.barcodeType || 'sin tipo'}`,
    `Raw: ${trace.rawCameraData || 'sin dato'}`,
    `Normalizado: ${trace.normalizedISBN || 'inválido'}`,
    `Checksum: ${trace.checksum}`,
    trace.scanState ? `Estado: ${trace.scanState}` : '',
    trace.candidates?.length ? `Candidatos: ${trace.candidates.join(', ')}` : '',
    trace.confirmedISBN ? `Confirmado: ${trace.confirmedISBN}` : '',
    `Servicio: ${trace.serviceISBN || 'sin consulta'}`,
    `Formulario/UI: ${trace.formISBN || 'sin formulario'} / ${trace.displayedISBN || 'sin UI'}`,
    ...providerResponses,
    trace.errorStage ? `Error: ${trace.errorStage}` : '',
  ].filter(Boolean);
}
