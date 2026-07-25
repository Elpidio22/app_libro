export const SESSION_STATES = Object.freeze({
  ACTIVE: 'activa',
  PENDING: 'pendiente',
  COMPLETED: 'completada',
});

export const SESSION_ORIGINS = Object.freeze({
  TIMER: 'cronometro',
  MANUAL: 'manual',
});

export const MAX_SESSION_SECONDS = 12 * 60 * 60;
export const LONG_ACTIVE_SESSION_MESSAGE = 'La sesion permanecio activa mas de 12 horas. Indica cuanto tiempo leiste realmente para poder guardarla.';
export const FUTURE_SESSION_ERROR_MESSAGE = 'La fecha y hora de la sesiÃ³n no pueden estar en el futuro.';

export function normalizeLocalDate(value) {
  const date = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsed = new Date(`${date}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : null;
}

export function normalizeLocalTime(value) {
  const time = String(value || '').trim();
  if (!/^\d{2}:\d{2}$/.test(time)) return null;
  const [hours, minutes] = time.split(':').map(Number);
  return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59 ? time : null;
}

export function buildLocalSessionInstant(date, time, {
  seconds = 0,
  milliseconds = 0,
} = {}) {
  const normalizedDate = normalizeLocalDate(date);
  if (!normalizedDate) throw new Error('La fecha de la sesiÃ³n no es vÃ¡lida.');
  const normalizedTime = normalizeLocalTime(time);
  if (!normalizedTime) throw new Error('La hora de la sesiÃ³n no es vÃ¡lida.');
  const safeSeconds = Number(seconds);
  const safeMilliseconds = Number(milliseconds);
  if (!Number.isInteger(safeSeconds) || safeSeconds < 0 || safeSeconds > 59) {
    throw new Error('La hora de la sesiÃ³n no es vÃ¡lida.');
  }
  if (!Number.isInteger(safeMilliseconds) || safeMilliseconds < 0 || safeMilliseconds > 999) {
    throw new Error('La hora de la sesiÃ³n no es vÃ¡lida.');
  }
  const instant = new Date(
    `${normalizedDate}T${normalizedTime}:${String(safeSeconds).padStart(2, '0')}.${String(safeMilliseconds).padStart(3, '0')}`
  );
  if (!Number.isFinite(instant.getTime())) throw new Error('La hora de la sesiÃ³n no es vÃ¡lida.');
  return { date: normalizedDate, time: normalizedTime, instant };
}

export function validateSessionInstantIsNotFuture(instant, now = new Date()) {
  const sessionMs = instant instanceof Date ? instant.getTime() : Date.parse(instant);
  const nowMs = now instanceof Date ? now.getTime() : Date.parse(now);
  if (!Number.isFinite(sessionMs) || !Number.isFinite(nowMs)) {
    throw new Error('La hora de la sesiÃ³n no es vÃ¡lida.');
  }
  if (sessionMs > nowMs) throw new Error(FUTURE_SESSION_ERROR_MESSAGE);
  return new Date(sessionMs);
}

export function calculateReadPages(startPage, endPage, totalPages = null) {
  const start = Number(startPage);
  const end = Number(endPage);
  const total = totalPages === null || totalPages === undefined || totalPages === '' ? null : Number(totalPages);
  if (!Number.isInteger(start) || start < 0) throw new Error('La página inicial no es válida.');
  if (!Number.isInteger(end) || end < 0) throw new Error('La página final no es válida.');
  if (end < start) throw new Error('La página final no puede ser menor que la inicial.');
  if (total !== null && (!Number.isInteger(total) || total < 0 || end > total)) {
    throw new Error('La página final no puede superar el total del libro.');
  }
  return end - start;
}

export function validateDurationSeconds(value) {
  const duration = Number(value);
  if (!Number.isInteger(duration) || duration <= 0) throw new Error('La duración debe ser mayor que cero.');
  if (duration > MAX_SESSION_SECONDS) throw new Error('La duración no puede superar 12 horas.');
  return duration;
}

export function isLongSessionDuration(value) {
  const duration = Number(value);
  return Number.isFinite(duration) && duration > MAX_SESSION_SECONDS;
}

export function elapsedSessionSeconds(session, now = new Date()) {
  const accumulated = Math.max(0, Number(session?.duracion_acumulada_segundos) || 0);
  if (!session || session.estado !== SESSION_STATES.ACTIVE || session.pausada_en) return accumulated;
  const lastStart = Date.parse(session.ultimo_inicio || session.hora_inicio);
  const nowMs = now instanceof Date ? now.getTime() : Date.parse(now);
  if (!Number.isFinite(lastStart) || !Number.isFinite(nowMs) || nowMs <= lastStart) return accumulated;
  return accumulated + Math.floor((nowMs - lastStart) / 1000);
}

export function validateReadingDates(startDate, finishDate) {
  const start = startDate ? normalizeLocalDate(startDate) : null;
  const finish = finishDate ? normalizeLocalDate(finishDate) : null;
  if (startDate && !start) throw new Error('La fecha de inicio no es válida.');
  if (finishDate && !finish) throw new Error('La fecha de finalización no es válida.');
  if (start && finish && finish < start) {
    throw new Error('La fecha de finalización no puede ser anterior a la fecha de inicio.');
  }
  return { start, finish };
}

export function readingCalendarDays(startDate, finishDate) {
  const { start, finish } = validateReadingDates(startDate, finishDate);
  if (!start || !finish) return null;
  return Math.round((Date.parse(`${finish}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86400000) + 1;
}
