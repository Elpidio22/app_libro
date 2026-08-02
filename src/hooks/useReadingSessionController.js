import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import {
  completarSesionDespues,
  descartarSesionActiva,
  guardarSesionActiva,
  guardarSesionActivaConDuracionCorregida,
  iniciarSesionLectura,
  obtenerSesionActiva,
  obtenerSesionesDeLibro,
  pausarSesionLectura,
  reanudarSesionLectura,
} from '../database';
import {
  elapsedSessionSeconds,
  isLongSessionDuration,
  validateDurationSeconds,
} from '../services/readingSessionService';

export function formatSessionTimer(seconds) {
  if (seconds == null) return '00:00';
  const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const rest = safeSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function useReadingSessionController(book, { onReload } = {}) {
  const [sessions, setSessions] = useState([]);
  const [active, setActive] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [closeVisible, setCloseVisible] = useState(false);
  const [finalPage, setFinalPage] = useState(String(book?.pagina_actual ?? 0));
  const [sessionNote, setSessionNote] = useState('');
  const [recoveryDuration, setRecoveryDuration] = useState('');
  const mountedRef = useRef(false);
  const loadGenerationRef = useRef(0);
  const busyRef = useRef(false);
  const bookUuid = book?.uuid ? String(book.uuid) : null;

  const openCloseSession = useCallback((seconds = elapsed) => {
    setElapsed(Math.max(0, Number(seconds) || 0));
    setFinalPage(String(book?.pagina_actual ?? 0));
    setSessionNote('');
    setRecoveryDuration('');
    setCloseVisible(true);
  }, [book?.pagina_actual, elapsed]);

  const load = useCallback(async () => {
    const loadId = loadGenerationRef.current + 1;
    loadGenerationRef.current = loadId;
    const requestedBookUuid = bookUuid;
    if (!requestedBookUuid) {
      if (mountedRef.current) {
        setSessions([]);
        setActive(null);
        setElapsed(0);
      }
      return false;
    }
    let history;
    let current;
    try {
      [history, current] = await Promise.all([
        obtenerSesionesDeLibro(requestedBookUuid),
        obtenerSesionActiva(requestedBookUuid),
      ]);
    } catch (error) {
      if (!mountedRef.current || loadGenerationRef.current !== loadId || bookUuid !== requestedBookUuid) return false;
      throw error;
    }
    if (!mountedRef.current || loadGenerationRef.current !== loadId || bookUuid !== requestedBookUuid) return false;
    setSessions(history);
    setActive(current);
    setElapsed(current ? elapsedSessionSeconds(current) : 0);
    return true;
  }, [bookUuid]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      loadGenerationRef.current += 1;
      busyRef.current = false;
    };
  }, []);

  useEffect(() => {
    load().catch((error) => {
      if (mountedRef.current) console.error(error);
    });
  }, [load]);

  useEffect(() => {
    if (!active || active.pausada_en) return undefined;
    const timer = setInterval(() => {
      if (mountedRef.current) setElapsed(elapsedSessionSeconds(active));
    }, 1000);
    return () => clearInterval(timer);
  }, [active]);

  const runAction = useCallback(async (action, { reloadParent = true } = {}) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    try {
      await action();
      if (!mountedRef.current) return false;
      const loaded = await load();
      if (loaded && reloadParent && mountedRef.current) await onReload?.();
      return true;
    } catch (error) {
      if (mountedRef.current) Alert.alert('No se pudo completar la acción', error.message);
      return false;
    } finally {
      busyRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  }, [load, onReload]);

  const start = useCallback(() => runAction(
    () => iniciarSesionLectura(bookUuid, Number(book?.pagina_actual)),
  ), [book?.pagina_actual, bookUuid, runAction]);

  const pause = useCallback(() => runAction(async () => {
    const paused = await pausarSesionLectura(bookUuid);
    setActive(paused);
    setElapsed(elapsedSessionSeconds(paused));
  }, { reloadParent: false }), [bookUuid, runAction]);

  const resume = useCallback(() => runAction(async () => {
    const resumed = await reanudarSesionLectura(bookUuid);
    if (resumed) {
      setActive(resumed);
      setElapsed(elapsedSessionSeconds(resumed));
    }
  }, { reloadParent: false }), [bookUuid, runAction]);

  const requestStop = useCallback(() => runAction(async () => {
    const seconds = elapsedSessionSeconds(active);
    if (isLongSessionDuration(seconds)) {
      openCloseSession(seconds);
      return;
    }
    if (active?.pausada_en) {
      openCloseSession(active.duracion_acumulada_segundos);
      return;
    }
    const paused = await pausarSesionLectura(bookUuid);
    setActive(paused);
    setElapsed(elapsedSessionSeconds(paused));
    openCloseSession(paused.duracion_acumulada_segundos);
  }, { reloadParent: false }), [active, bookUuid, openCloseSession, runAction]);

  const parseRecoveryDurationSeconds = useCallback(() => {
    const raw = String(recoveryDuration || '').trim();
    if (!/^\d+$/.test(raw)) throw new Error('La duración debe ser mayor que cero y no superar las 12 horas.');
    return validateDurationSeconds(Number(raw) * 60);
  }, [recoveryDuration]);

  const saveActive = useCallback(() => {
    const requiresRecovery = isLongSessionDuration(elapsed);
    let correctedDuration = null;
    if (requiresRecovery) {
      try {
        correctedDuration = parseRecoveryDurationSeconds();
      } catch (error) {
        Alert.alert('Duración inválida', error.message);
        return false;
      }
    }
    return runAction(async () => {
      if (requiresRecovery) {
        await guardarSesionActivaConDuracionCorregida(bookUuid, Number(finalPage), correctedDuration, sessionNote);
      } else {
        await guardarSesionActiva(bookUuid, Number(finalPage), sessionNote);
      }
      setCloseVisible(false);
      setRecoveryDuration('');
    });
  }, [bookUuid, elapsed, finalPage, parseRecoveryDurationSeconds, runAction, sessionNote]);

  const continueFromClose = useCallback(() => {
    if (!active?.pausada_en) {
      setCloseVisible(false);
      return false;
    }
    return runAction(async () => {
      await reanudarSesionLectura(bookUuid);
      setCloseVisible(false);
      setRecoveryDuration('');
    });
  }, [active?.pausada_en, bookUuid, runAction]);

  const completeLater = useCallback(() => runAction(async () => {
    await completarSesionDespues(bookUuid, sessionNote);
    setCloseVisible(false);
  }), [bookUuid, runAction, sessionNote]);

  const discardActive = useCallback(() => runAction(async () => {
    await descartarSesionActiva(bookUuid);
    setCloseVisible(false);
  }), [bookUuid, runAction]);

  const closeStopDialog = useCallback(() => {
    setCloseVisible(false);
  }, []);

  return useMemo(() => ({
    sessions,
    active,
    busy,
    elapsed,
    elapsedLabel: formatSessionTimer(elapsed),
    isPaused: Boolean(active?.pausada_en),
    hasActiveSession: Boolean(active),
    closeVisible,
    finalPage,
    sessionNote,
    recoveryDuration,
    setFinalPage,
    setSessionNote,
    setRecoveryDuration,
    load,
    refresh: load,
    runAction,
    start,
    pause,
    resume,
    requestStop,
    saveActive,
    continueFromClose,
    completeLater,
    discardActive,
    closeStopDialog,
  }), [
    sessions,
    active,
    busy,
    elapsed,
    closeVisible,
    finalPage,
    sessionNote,
    recoveryDuration,
    load,
    runAction,
    start,
    pause,
    resume,
    requestStop,
    saveActive,
    continueFromClose,
    completeLater,
    discardActive,
    closeStopDialog,
  ]);
}
