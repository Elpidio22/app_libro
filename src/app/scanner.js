import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import Constants from 'expo-constants';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { insertarLibro, obtenerLibroPorISBN } from '../database';
import {
  buscarLibroPorISBN,
  normalizarISBN,
  obtenerVariantesISBN,
} from '../services/isbnService';
import {
  addScanSample,
  ISBN_SCAN_STATUS,
} from '../services/isbnScanStabilizer';
import {
  applyISBNDiagnosticEvent,
  createISBNTrace,
  isScannerTestVariant,
  summarizeTrace,
} from '../services/isbnDiagnostics';
import {
  OCR_ISBN_STATUS,
  validarISBNImpresoConOCR,
} from '../services/isbnOcrService';
import {
  descartarPortadaTemporal,
  obtenerFeedbackPortada,
  optimizarYGuardarPortada,
  pegarPortadaDesdePortapapeles,
  PortadaError,
} from '../portadas';
import { Theme } from '../constants/theme';
import { PremiumButton } from '../components/PremiumUI';
import { useKeyboardAwareScroll } from '../hooks/useKeyboardAwareScroll';

const FORMULARIO_VACIO = {
  isbn: '',
  titulo: '',
  autor: '',
  paginas_totales: '',
  portada_url: null,
};

const APP_VARIANT = Constants.expoConfig?.extra?.appVariant;
const IS_PREVIEW = APP_VARIANT === 'preview';
const IS_SCANNER_TEST = isScannerTestVariant(APP_VARIANT);
const CAMERA_DIAGNOSTIC_EMPTY = {
  ready: false,
  mountError: '',
  lastEvent: 'idle',
};

const OCR_RESULT_EMPTY = {
  status: '',
  barcodeIsbn: '',
  ocrIsbns: [],
  matchedIsbn: '',
  printedIsbn: '',
  errorCode: '',
  errorMessage: '',
};

function camposPersistibles(resultado, isbnConfirmado = resultado.isbn) {
  return {
    isbn: isbnConfirmado || resultado.isbn,
    titulo: resultado.data?.titulo || '',
    autor: resultado.data?.autor || '',
    paginas_totales: resultado.data?.paginas_totales || '',
    portada_url: resultado.data?.portada_url || null,
  };
}

function mensajeParaResultado(resultado) {
  if (resultado.status === 'not_found') {
    return {
      titulo: 'Edición no encontrada',
      mensaje: 'El ISBN es válido, pero esta edición no aparece en los catálogos consultados.',
    };
  }
  if (resultado.status === 'rate_limited') {
    return {
      titulo: 'Catálogos temporalmente limitados',
      mensaje: 'Los catálogos recibieron demasiadas consultas. Espera un momento y vuelve a intentarlo.',
    };
  }
  if (resultado.status === 'canceled') return null;
  return {
    titulo: 'No se pudieron consultar los catálogos',
    mensaje: 'No pudimos consultar los catálogos. Revisa la conexión y vuelve a intentarlo.',
  };
}

export default function AltaLibroScreen() {
  const scanLock = useRef(false);
  const searchLockRef = useRef(false);
  const ocrLockRef = useRef(false);
  const cameraRef = useRef(null);
  const scanSamplesRef = useRef([]);
  const diagnosticAttemptRef = useRef(0);
  const { scrollRef: formScrollRef, keyboardHeight, onInputFocus, onScroll } = useKeyboardAwareScroll();
  const isMountedRef = useRef(false);
  const searchControllerRef = useRef(null);
  const portadaTemporalRef = useRef(null);
  const saveLockRef = useRef(false);
  const [modo, setModo] = useState(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [isFocused, setIsFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ocrProcessing, setOcrProcessing] = useState(false);
  const [searchingManual, setSearchingManual] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [codigoDetectado, setCodigoDetectado] = useState(null);
  const [scanSamples, setScanSamples] = useState([]);
  const [scanStatus, setScanStatus] = useState(ISBN_SCAN_STATUS.SCANNING);
  const [candidateIsbn, setCandidateIsbn] = useState('');
  const [confirmedIsbn, setConfirmedIsbn] = useState('');
  const [focusedField, setFocusedField] = useState(null);
  const [mensaje, setMensaje] = useState('Alinea el código ISBN dentro del marco');
  const [formulario, setFormulario] = useState(FORMULARIO_VACIO);
  const [isbnDiagnostics, setIsbnDiagnostics] = useState([]);
  const [cameraDiagnostic, setCameraDiagnostic] = useState(CAMERA_DIAGNOSTIC_EMPTY);
  const [ocrResult, setOcrResult] = useState(OCR_RESULT_EMPTY);

  useFocusEffect(useCallback(() => {
    isMountedRef.current = true;
    setIsFocused(true);
    return () => {
      isMountedRef.current = false;
      searchControllerRef.current?.abort();
      searchControllerRef.current = null;
      ocrLockRef.current = false;
      descartarPortadaTemporal(portadaTemporalRef.current);
      portadaTemporalRef.current = null;
      setIsFocused(false);
    };
  }, []));

  function limpiarEscaner() {
    searchControllerRef.current?.abort();
    searchControllerRef.current = null;
    ocrLockRef.current = false;
    descartarPortadaTemporal(portadaTemporalRef.current);
    portadaTemporalRef.current = null;
    scanLock.current = false;
    searchLockRef.current = false;
    setPaused(false);
    setLoading(false);
    setOcrProcessing(false);
    setConfirmando(false);
    setTorchEnabled(false);
    setCodigoDetectado(null);
    scanSamplesRef.current = [];
    setScanSamples([]);
    setScanStatus(ISBN_SCAN_STATUS.SCANNING);
    setCandidateIsbn('');
    setConfirmedIsbn('');
    setOcrResult(OCR_RESULT_EMPTY);
    setFormulario(FORMULARIO_VACIO);
    setMensaje('Alinea el código ISBN dentro del marco');
  }

  function registrarTrazaInicial(trace) {
    if (!IS_SCANNER_TEST) return;
    console.log('[ISBN_PIPELINE_DIAGNOSTIC]', JSON.stringify({ stage: 'camera_event', ...trace }));
    setIsbnDiagnostics((actuales) => [trace, ...actuales].slice(0, 3));
  }

  function registrarEventoDiagnostico(attempt, event) {
    if (!IS_SCANNER_TEST) return;
    console.log('[ISBN_PIPELINE_DIAGNOSTIC]', JSON.stringify({ attempt, ...event }));
    setIsbnDiagnostics((actuales) => actuales.map((trace) => (
      trace.attempt === attempt ? applyISBNDiagnosticEvent(trace, event) : trace
    )));
  }

  function registrarCamaraDiagnostico(event) {
    if (!IS_SCANNER_TEST) return;
    console.log('[ISBN_CAMERA_DIAGNOSTIC]', JSON.stringify(event));
    setCameraDiagnostic((actual) => ({ ...actual, ...event }));
  }

  function seleccionarModo(nuevoModo) {
    if (nuevoModo !== modo) Haptics.selectionAsync().catch(() => {});
    setModo(nuevoModo);
    limpiarEscaner();
  }

  function abrirModoManual(isbn = '') {
    searchControllerRef.current?.abort();
    searchControllerRef.current = null;
    setModo('manual');
    scanLock.current = false;
    searchLockRef.current = false;
    ocrLockRef.current = false;
    setPaused(false);
    setLoading(false);
    setOcrProcessing(false);
    setConfirmando(false);
    scanSamplesRef.current = [];
    setScanSamples([]);
    setScanStatus(ISBN_SCAN_STATUS.SCANNING);
    setCandidateIsbn('');
    setConfirmedIsbn(isbn);
    setOcrResult(OCR_RESULT_EMPTY);
    setFormulario({ ...FORMULARIO_VACIO, isbn });
  }

  function actualizarCampo(campo, valor) {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
  }

  function mantenerInputVisible(event, extraOffset = 110) {
    onInputFocus(event, Math.max(24, extraOffset - 86));
  }

  function enfocarCampo(campo, event) {
    setFocusedField(campo);
    mantenerInputVisible(event);
  }

  async function capturarImagenTemporalOCR() {
    if (!cameraRef.current?.takePictureAsync) {
      throw Object.assign(new Error('La cámara no permite capturar una imagen temporal.'), {
        code: 'OCR_CAPTURE_UNAVAILABLE',
      });
    }
    return cameraRef.current.takePictureAsync({
      quality: 0.55,
      skipProcessing: true,
    });
  }

  async function descartarImagenTemporalOCR(uri) {
    try {
      if (!uri) return;
      new File(uri).delete();
    } catch (error) {
      registrarCamaraDiagnostico({
        lastEvent: 'ocr_temp_cleanup_failed',
        mountError: error?.message || 'ocr_temp_cleanup_failed',
      });
    }
  }

  async function validarCandidatoConOCR(isbn, diagnosticAttempt) {
    if (ocrLockRef.current) return;
    ocrLockRef.current = true;
    setOcrProcessing(true);
    setOcrResult(OCR_RESULT_EMPTY);
    setMensaje(`Verificando el ISBN impreso ${isbn} con OCR local...`);
    registrarEventoDiagnostico(diagnosticAttempt, {
      stage: 'ocr_started',
      displayedISBN: isbn,
    });

    const resultado = await validarISBNImpresoConOCR({
      barcodeIsbn: isbn,
      captureImage: capturarImagenTemporalOCR,
      cleanupImageUri: descartarImagenTemporalOCR,
    });

    ocrLockRef.current = false;
    if (!isMountedRef.current) return;
    setOcrProcessing(false);
    setOcrResult(resultado);
    registrarEventoDiagnostico(diagnosticAttempt, {
      stage: 'ocr_result',
      ocrStatus: resultado.status,
      displayedISBN: isbn,
      printedISBN: resultado.printedIsbn,
      ocrCandidates: resultado.ocrIsbns,
      error: resultado.errorCode || '',
    });

    if (resultado.status === OCR_ISBN_STATUS.MATCH) {
      setMensaje('ISBN verificado visualmente. Confirma la búsqueda si coincide con tu libro.');
      return;
    }
    if (resultado.status === OCR_ISBN_STATUS.DISCREPANCY) {
      setMensaje('El ISBN del código de barras no coincide con el ISBN impreso.');
      return;
    }
    if (resultado.status === OCR_ISBN_STATUS.AMBIGUOUS) {
      setMensaje('El OCR detectó varios ISBN posibles. Elige uno explícitamente o reintenta.');
      return;
    }
    if (resultado.status === OCR_ISBN_STATUS.UNCERTAIN) {
      setMensaje('El OCR no pudo leer un ISBN impreso con seguridad.');
      return;
    }
    setMensaje('No se pudo ejecutar el OCR local. Puedes confirmar el ISBN escaneado o cargarlo manualmente.');
  }

  async function detectarISBN({ type, data }) {
    if (scanLock.current || loading || ocrProcessing || confirmando) return;
    const isbn = normalizarISBN(data);
    const variantes = obtenerVariantesISBN(isbn);
    const diagnosticAttempt = diagnosticAttemptRef.current + 1;
    const trace = createISBNTrace({
      attempt: diagnosticAttempt,
      event: { type, data },
      normalizedISBN: isbn,
      variants: variantes,
    });
    if (IS_SCANNER_TEST) {
      diagnosticAttemptRef.current = diagnosticAttempt;
      registrarTrazaInicial(trace);
    }
    if (!isbn || variantes.length === 0) {
      setCodigoDetectado({ type, data, isbn: null });
      setMensaje('El código detectado no es un ISBN válido. Sigue apuntando a otro código.');
      return;
    }

    const { decision } = addScanSample(scanSamplesRef.current, { type, data });
    scanSamplesRef.current = decision.samples;
    setScanSamples(decision.samples);
    setScanStatus(decision.status);
    setCodigoDetectado({ type, data, isbn });

    if (decision.status === ISBN_SCAN_STATUS.UNSTABLE) {
      scanLock.current = true;
      setPaused(true);
      setCandidateIsbn('');
      setOcrResult(OCR_RESULT_EMPTY);
      registrarEventoDiagnostico(diagnosticAttempt, {
        stage: 'scan_state',
        scanState: decision.status,
        candidates: decision.candidates.map((candidate) => candidate.isbn),
      });
      setMensaje('La lectura no fue estable. Detectamos mas de un ISBN posible.');
      return;
    }

    if (decision.status === ISBN_SCAN_STATUS.CANDIDATE) {
      scanLock.current = true;
      setPaused(true);
      setCandidateIsbn(decision.candidateIsbn);
      registrarEventoDiagnostico(diagnosticAttempt, {
        stage: 'scan_state',
        scanState: decision.status,
        candidates: decision.candidates.map((candidate) => candidate.isbn),
        displayedISBN: decision.candidateIsbn,
      });
      await validarCandidatoConOCR(decision.candidateIsbn, diagnosticAttempt);
      return;
    }

    registrarEventoDiagnostico(diagnosticAttempt, {
      stage: 'scan_state',
      scanState: decision.status,
      candidates: decision.candidates.map((candidate) => candidate.isbn),
      displayedISBN: isbn,
    });
    setMensaje(`Recolectando lecturas ISBN ${isbn} (${decision.validSamples.length}/3)...`);
    if (Object.values(ISBN_SCAN_STATUS).includes(decision.status)) return;

    scanLock.current = true;
    setCodigoDetectado({ type, data, isbn });
    searchControllerRef.current?.abort();
    const controller = new AbortController();
    searchControllerRef.current = controller;
    setPaused(true);
    setLoading(true);
    setMensaje(`Buscando ISBN ${isbn}…`);
    try {
      if (await obtenerLibroPorISBN(isbn)) {
        if (!isMountedRef.current || controller.signal.aborted) return;
        Alert.alert('Libro duplicado', 'Este ISBN ya existe en tu biblioteca.', [
          { text: 'Entendido', onPress: limpiarEscaner },
        ]);
        return;
      }

      const resultado = await buscarLibroPorISBN(isbn, {
        signal: controller.signal,
        onDiagnostic: IS_SCANNER_TEST
          ? (event) => registrarEventoDiagnostico(diagnosticAttempt, event)
          : undefined,
      });
      if (!isMountedRef.current || controller.signal.aborted) return;
      if (resultado.status !== 'found') {
        const feedback = mensajeParaResultado(resultado);
        if (!feedback) return;
        Alert.alert(
          feedback.titulo,
          feedback.mensaje,
          [
            { text: 'Volver a escanear', style: 'cancel', onPress: limpiarEscaner },
            { text: 'Completar manualmente', onPress: () => abrirModoManual(isbn) },
          ]
        );
        return;
      }

      const encontrado = camposPersistibles(resultado, isbn);
      setFormulario(encontrado);
      setConfirmando(true);
      registrarEventoDiagnostico(diagnosticAttempt, {
        stage: 'form_state',
        formISBN: encontrado.isbn,
        displayedISBN: encontrado.isbn,
      });
      setMensaje(`ISBN ${isbn} · ${resultado.fuentes.join(' + ')}`);
    } catch (error) {
      if (!isMountedRef.current || controller.signal.aborted) return;
      registrarEventoDiagnostico(diagnosticAttempt, {
        stage: 'error',
        error: error?.message || 'Error de búsqueda',
      });
      console.error(error);
      Alert.alert('Error de búsqueda', 'No fue posible consultar los catálogos.', [
        { text: 'Reintentar', style: 'cancel', onPress: limpiarEscaner },
        { text: 'Carga manual', onPress: () => abrirModoManual(isbn) },
      ]);
    } finally {
      if (searchControllerRef.current === controller) searchControllerRef.current = null;
      if (isMountedRef.current && !controller.signal.aborted) setLoading(false);
    }
  }

  async function consultarISBNConfirmado(isbn) {
    if (!isbn || searchLockRef.current) return;
    searchLockRef.current = true;
    scanLock.current = true;
    setConfirmedIsbn(isbn);
    const diagnosticAttempt = diagnosticAttemptRef.current;
    registrarEventoDiagnostico(diagnosticAttempt, {
      stage: 'confirmed_isbn',
      isbn,
    });

    searchControllerRef.current?.abort();
    const controller = new AbortController();
    searchControllerRef.current = controller;
    setPaused(true);
    setLoading(true);
    setMensaje(`Buscando ISBN ${isbn}...`);
    try {
      if (await obtenerLibroPorISBN(isbn)) {
        if (!isMountedRef.current || controller.signal.aborted) return;
        Alert.alert('Libro duplicado', 'Este ISBN ya existe en tu biblioteca.', [
          { text: 'Entendido', onPress: limpiarEscaner },
        ]);
        return;
      }

      const resultado = await buscarLibroPorISBN(isbn, {
        signal: controller.signal,
        onDiagnostic: IS_SCANNER_TEST
          ? (event) => registrarEventoDiagnostico(diagnosticAttempt, event)
          : undefined,
      });
      if (!isMountedRef.current || controller.signal.aborted) return;
      if (resultado.status !== 'found') {
        const feedback = mensajeParaResultado(resultado);
        if (!feedback) return;
        Alert.alert(
          feedback.titulo,
          feedback.mensaje,
          [
            { text: 'Volver a escanear', style: 'cancel', onPress: limpiarEscaner },
            { text: 'Completar manualmente', onPress: () => abrirModoManual(isbn) },
          ]
        );
        return;
      }

      const encontrado = camposPersistibles(resultado, isbn);
      setFormulario(encontrado);
      setConfirmando(true);
      registrarEventoDiagnostico(diagnosticAttempt, {
        stage: 'form_state',
        formISBN: encontrado.isbn,
        displayedISBN: encontrado.isbn,
      });
      setMensaje(`ISBN ${isbn} - ${resultado.fuentes.join(' + ')}`);
    } catch (error) {
      if (!isMountedRef.current || controller.signal.aborted) return;
      registrarEventoDiagnostico(diagnosticAttempt, {
        stage: 'error',
        error: error?.message || 'Error de busqueda',
      });
      console.error(error);
      Alert.alert('Error de busqueda', 'No fue posible consultar los catalogos.', [
        { text: 'Reintentar', style: 'cancel', onPress: limpiarEscaner },
        { text: 'Carga manual', onPress: () => abrirModoManual(isbn) },
      ]);
    } finally {
      if (searchControllerRef.current === controller) searchControllerRef.current = null;
      if (isMountedRef.current && !controller.signal.aborted) setLoading(false);
      searchLockRef.current = false;
    }
  }

  async function seleccionarPortada() {
    try {
      const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permiso.granted) {
        throw new PortadaError('PERMISO_DENEGADO', 'No se concedió acceso a la galería.');
      }
      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [2, 3],
        quality: 0.85,
      });
      if (resultado.canceled) return;
      const asset = resultado.assets[0];
      const portadaOptimizada = await optimizarYGuardarPortada(asset.uri, { temporal: true });
      descartarPortadaTemporal(portadaTemporalRef.current);
      portadaTemporalRef.current = portadaOptimizada;
      actualizarCampo('portada_url', portadaOptimizada);
      if (!portadaOptimizada) {
        Alert.alert('Portada no disponible', 'El libro usará el marcador gris por defecto.');
      }
    } catch (error) {
      console.error(error);
      const feedback = obtenerFeedbackPortada(error, 'No se pudo guardar la portada');
      Alert.alert(feedback.titulo, feedback.mensaje);
    }
  }

  async function pegarPortada() {
    try {
      const portada = await pegarPortadaDesdePortapapeles({ temporal: true });
      if (!portada) {
        Alert.alert(
          'No hay una imagen para pegar',
          'Copia una imagen desde el navegador, la galería u otra aplicación y vuelve a intentarlo.'
        );
        return;
      }
      descartarPortadaTemporal(portadaTemporalRef.current);
      portadaTemporalRef.current = portada;
      actualizarCampo('portada_url', portada);
    } catch (error) {
      console.error(error);
      const feedback = obtenerFeedbackPortada(error, 'No se pudo pegar la portada');
      Alert.alert(feedback.titulo, feedback.mensaje);
    }
  }

  async function buscarISBNManual() {
    if (searchControllerRef.current) return;
    const isbn = normalizarISBN(formulario.isbn);
    if (!isbn || obtenerVariantesISBN(isbn).length === 0) {
      Alert.alert('ISBN inválido', 'El código detectado no es un ISBN válido. Revisa sus dígitos y el checksum.');
      return;
    }

    searchControllerRef.current?.abort();
    const controller = new AbortController();
    searchControllerRef.current = controller;
    setSearchingManual(true);
    try {
      if (await obtenerLibroPorISBN(isbn)) {
        if (!isMountedRef.current || controller.signal.aborted) return;
        Alert.alert('Libro duplicado', 'Este ISBN ya existe en tu biblioteca.');
        return;
      }
      const resultado = await buscarLibroPorISBN(isbn, { signal: controller.signal });
      if (!isMountedRef.current || controller.signal.aborted) return;
      if (resultado.status !== 'found') {
        const feedback = mensajeParaResultado(resultado);
        if (!feedback) return;
        Alert.alert(
          feedback.titulo,
          `${feedback.mensaje} Los datos que escribiste se conservaron.`
        );
        actualizarCampo('isbn', isbn);
        return;
      }
      const encontrado = camposPersistibles(resultado);
      setFormulario((actual) => ({
        ...actual,
        isbn,
        titulo: actual.titulo || encontrado.titulo,
        autor: actual.autor || encontrado.autor,
        paginas_totales: actual.paginas_totales || encontrado.paginas_totales,
        portada_url: actual.portada_url || encontrado.portada_url,
      }));
      Alert.alert('Datos encontrados', `Completamos los campos disponibles desde ${resultado.fuentes.join(' y ')}. Puedes corregirlos antes de guardar.`);
    } catch (error) {
      if (!isMountedRef.current || controller.signal.aborted) return;
      console.error(error);
      Alert.alert('No se pudo buscar', 'Revisa tu conexión e inténtalo nuevamente. Los datos que escribiste se conservaron.');
    } finally {
      if (searchControllerRef.current === controller) searchControllerRef.current = null;
      if (isMountedRef.current && !controller.signal.aborted) setSearchingManual(false);
    }
  }

  function liberarSaveLockDiferido() {
    Promise.resolve().then(() => {
      saveLockRef.current = false;
    });
  }

  async function guardarLibro() {
    if (saveLockRef.current) return;
    saveLockRef.current = true;
    if (!formulario.titulo.trim()) {
      Alert.alert('Falta el título', 'El título es obligatorio.');
      liberarSaveLockDiferido();
      return;
    }
    const isbn = formulario.isbn.trim() ? normalizarISBN(formulario.isbn) : null;
    if (formulario.isbn.trim() && (!isbn || obtenerVariantesISBN(isbn).length === 0)) {
      Alert.alert('ISBN inválido', 'El ISBN no supera la validación matemática. Revisa sus dígitos.');
      liberarSaveLockDiferido();
      return;
    }
    const paginas = formulario.paginas_totales === '' ? null : Number(formulario.paginas_totales);
    if (paginas !== null && (!Number.isInteger(paginas) || paginas < 0)) {
      Alert.alert('Páginas inválidas', 'Ingresa una cantidad válida de páginas.');
      liberarSaveLockDiferido();
      return;
    }

    setSaving(true);
    try {
      await insertarLibro({
        isbn,
        titulo: formulario.titulo,
        autor: formulario.autor,
        paginas_totales: paginas,
        portada_url: formulario.portada_url || null,
        pagina_actual: 0,
        estado: 'quiero leer',
      });
      portadaTemporalRef.current = null;
      if (!isMountedRef.current) return;
      Alert.alert('Libro guardado', 'El libro fue añadido a tu biblioteca.', [
        { text: 'Continuar', onPress: () => seleccionarModo(modo) },
      ]);
    } catch (error) {
      console.error(error);
      const duplicado = String(error?.message).includes('UNIQUE');
      if (isMountedRef.current) {
        if (error?.codigo) {
          const feedback = obtenerFeedbackPortada(error, 'No se pudo guardar la portada');
          Alert.alert(feedback.titulo, feedback.mensaje);
        } else {
          Alert.alert('No se pudo guardar', duplicado ? 'Ese ISBN ya existe en tu biblioteca.' : error.message);
        }
      }
    } finally {
      saveLockRef.current = false;
      if (isMountedRef.current) setSaving(false);
    }
  }

  async function solicitarPermisoCamara() {
    try {
      const resultado = await requestPermission();
      if (!resultado.granted && isMountedRef.current) {
        Alert.alert(
          'Permiso de cámara denegado',
          'No podemos abrir el escáner sin acceso a la cámara. Puedes habilitar el permiso desde los ajustes del dispositivo o usar la carga manual.'
        );
      }
    } catch (error) {
      console.error(error);
      if (isMountedRef.current) {
        Alert.alert(
          'No se pudo solicitar el permiso',
          'El sistema no pudo abrir la solicitud de cámara. Usa la carga manual o inténtalo nuevamente.'
        );
      }
    }
  }

  function PanelDecisionEscaneo() {
    if (ocrProcessing && candidateIsbn) {
      return (
        <View style={styles.decisionPanel}>
          <ActivityIndicator color={Theme.colors.accentInteractive} />
          <Text style={styles.decisionTitle}>Verificando ISBN impreso</Text>
          <Text style={styles.candidateISBN}>{candidateIsbn}</Text>
          <Text style={styles.decisionText}>
            Estamos leyendo el nÃºmero impreso con OCR local. La imagen temporal se descarta al terminar.
          </Text>
        </View>
      );
    }

    if (scanStatus === ISBN_SCAN_STATUS.UNSTABLE) {
      return (
        <View style={styles.decisionPanel}>
          <Ionicons name="warning-outline" size={24} color={Theme.colors.warning} />
          <Text style={styles.decisionTitle}>Lectura contradictoria</Text>
          <Text style={styles.decisionText}>
            La camara detecto mas de un ISBN valido. No vamos a consultar catalogos hasta que repitas la lectura o lo ingreses manualmente.
          </Text>
          <View style={styles.decisionActions}>
            <Pressable style={styles.secondaryButtonCompact} onPress={limpiarEscaner}>
              <Text style={styles.secondaryText}>VOLVER A ESCANEAR</Text>
            </Pressable>
            <Pressable style={styles.secondaryButtonCompact} onPress={() => abrirModoManual('')}>
              <Text style={styles.secondaryText}>INGRESAR MANUALMENTE</Text>
            </Pressable>
          </View>
        </View>
      );
    }

    if (scanStatus === ISBN_SCAN_STATUS.CANDIDATE && candidateIsbn) {
      const permiteBuscarCandidato = [
        OCR_ISBN_STATUS.MATCH,
        OCR_ISBN_STATUS.UNCERTAIN,
        OCR_ISBN_STATUS.ERROR,
        '',
      ].includes(ocrResult.status);
      const ocrIcon = ocrResult.status === OCR_ISBN_STATUS.MATCH
        ? 'checkmark-circle-outline'
        : ocrResult.status === OCR_ISBN_STATUS.DISCREPANCY || ocrResult.status === OCR_ISBN_STATUS.AMBIGUOUS
          ? 'warning-outline'
          : 'eye-outline';
      const ocrColor = ocrResult.status === OCR_ISBN_STATUS.MATCH
        ? Theme.colors.success
        : ocrResult.status === OCR_ISBN_STATUS.DISCREPANCY || ocrResult.status === OCR_ISBN_STATUS.AMBIGUOUS
          ? Theme.colors.warning
          : Theme.colors.accentInteractive;
      return (
        <View style={styles.decisionPanel}>
          <Ionicons name={ocrIcon} size={24} color={ocrColor} />
          <Text style={styles.decisionTitle}>
            {ocrResult.status === OCR_ISBN_STATUS.MATCH ? 'ISBN verificado' : 'ISBN detectado'}
          </Text>
          <Text style={styles.candidateISBN}>{candidateIsbn}</Text>
          <Text style={styles.decisionText}>
            {ocrResult.status === OCR_ISBN_STATUS.MATCH
              ? 'El nÃºmero impreso coincide con el cÃ³digo detectado. La bÃºsqueda queda pendiente de tu confirmaciÃ³n.'
              : ocrResult.status === OCR_ISBN_STATUS.DISCREPANCY
                ? `El OCR leyÃ³ otro ISBN impreso: ${ocrResult.printedIsbn}. Elige explÃ­citamente cuÃ¡l usar.`
                : ocrResult.status === OCR_ISBN_STATUS.AMBIGUOUS
                  ? `El OCR leyÃ³ varios ISBN: ${ocrResult.ocrIsbns.join(', ')}. Reintenta o ingresa el correcto.`
                  : ocrResult.status === OCR_ISBN_STATUS.UNCERTAIN
                    ? 'El OCR no pudo confirmar un ISBN impreso. Puedes buscar el escaneado si lo comparaste visualmente.'
                    : ocrResult.status === OCR_ISBN_STATUS.ERROR
                      ? 'El OCR local no pudo procesar la imagen temporal. Puedes confirmar el ISBN escaneado o cargarlo manualmente.'
                      : 'Compara el nÃºmero con el ISBN impreso antes de buscar.'}
          </Text>
          {permiteBuscarCandidato ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Buscar este ISBN ${candidateIsbn}`}
              style={({ pressed }) => [styles.confirmSearchButton, pressed && styles.segmentPressed, loading && styles.disabled]}
              onPress={() => consultarISBNConfirmado(candidateIsbn)}
              disabled={loading}
            >
              <Ionicons name="search" size={19} color={Theme.colors.background} />
              <Text style={styles.confirmSearchText}>BUSCAR ESTE ISBN</Text>
            </Pressable>
          ) : null}
          {ocrResult.status === OCR_ISBN_STATUS.DISCREPANCY && ocrResult.printedIsbn ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Buscar ISBN impreso ${ocrResult.printedIsbn}`}
              style={({ pressed }) => [styles.confirmSearchButton, styles.warningSearchButton, pressed && styles.segmentPressed, loading && styles.disabled]}
              onPress={() => consultarISBNConfirmado(ocrResult.printedIsbn)}
              disabled={loading}
            >
              <Ionicons name="search" size={19} color={Theme.colors.background} />
              <Text style={styles.confirmSearchText}>BUSCAR ISBN IMPRESO</Text>
            </Pressable>
          ) : null}
          <View style={styles.decisionActions}>
            <Pressable style={styles.secondaryButtonCompact} onPress={limpiarEscaner}>
              <Text style={styles.secondaryText}>VOLVER A ESCANEAR</Text>
            </Pressable>
            <Pressable style={styles.secondaryButtonCompact} onPress={() => abrirModoManual(ocrResult.printedIsbn || candidateIsbn)}>
              <Text style={styles.secondaryText}>CORREGIR MANUALMENTE</Text>
            </Pressable>
          </View>
        </View>
      );
    }

    return null;
  }

  function PanelDiagnosticoISBN() {
    if (!IS_SCANNER_TEST) return null;
    const trace = isbnDiagnostics[0];
    const cameraLines = [
      `Cámara: focus=${isFocused ? 'sí' : 'no'} loading=${loading ? 'sí' : 'no'} paused=${paused ? 'sí' : 'no'}`,
      `Permiso=${permission?.granted ? 'granted' : 'no'} torch=${torchEnabled ? 'on' : 'off'} ready=${cameraDiagnostic.ready ? 'sí' : 'no'}`,
      `Evento cámara: ${cameraDiagnostic.lastEvent}${cameraDiagnostic.mountError ? ` · ${cameraDiagnostic.mountError}` : ''}`,
      `Escaneo: ${scanStatus} muestras=${scanSamples.length} candidato=${candidateIsbn || 'sin candidato'} confirmado=${confirmedIsbn || 'sin confirmar'}`,
    ];
    return (
      <View style={styles.diagnosticPanel} pointerEvents="none">
        <Text style={styles.diagnosticTitle}>DIAGNÓSTICO SCANNER TEST</Text>
        {[...cameraLines, ...summarizeTrace(trace)].map((line, index) => (
          <Text key={`${index}-${line}`} style={styles.diagnosticText}>{line}</Text>
        ))}
      </View>
    );
  }

  function FormularioLibro({ permitePortadaLocal = false }) {
    return (
      <ScrollView
        ref={formScrollRef}
        style={styles.formScroll}
        contentContainerStyle={[styles.formContent, Platform.OS === 'android' && { paddingBottom: Theme.spacing.xxxl + keyboardHeight }]}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        showsVerticalScrollIndicator={false}
      >
        <PanelDiagnosticoISBN />
        {formulario.portada_url ? (
          <Image source={{ uri: formulario.portada_url }} style={styles.cover} />
        ) : (
          <View style={[styles.cover, styles.placeholder]}><Ionicons name="book-outline" size={52} color={Theme.colors.textSecondary} /></View>
        )}
        {permitePortadaLocal ? (
          <View style={styles.coverActions}>
            <Pressable style={[styles.secondaryButton, styles.coverAction]} onPress={seleccionarPortada}>
              <Ionicons name="image-outline" size={18} color={Theme.colors.textSecondary} />
              <Text style={styles.secondaryText}>GALERÍA</Text>
            </Pressable>
            <Pressable style={[styles.secondaryButton, styles.coverAction]} onPress={pegarPortada}>
              <Ionicons name="clipboard-outline" size={18} color={Theme.colors.textSecondary} />
              <Text style={styles.secondaryText}>PEGAR IMAGEN</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={styles.card}>
          <Text style={styles.label}>ISBN (OPCIONAL)</Text>
          <View style={styles.isbnRow}>
            <TextInput
              value={formulario.isbn}
              onFocus={(event) => enfocarCampo('isbn', event)}
              onBlur={() => setFocusedField(null)}
              onChangeText={(value) => actualizarCampo('isbn', value)}
              onSubmitEditing={buscarISBNManual}
              style={[styles.input, focusedField === 'isbn' && styles.inputFocused, styles.isbnInput]}
              placeholder="978…"
              placeholderTextColor={Theme.colors.textTertiary}
              autoCapitalize="characters"
              returnKeyType="search"
            />
            <Pressable
              style={[styles.isbnSearchButton, searchingManual && styles.disabled]}
              onPress={buscarISBNManual}
              disabled={searchingManual}
            >
              {searchingManual
                ? <ActivityIndicator size="small" color={Theme.colors.textSecondary} />
                : <Ionicons name="search" size={20} color={Theme.colors.textSecondary} />}
            </Pressable>
          </View>
          <Text style={styles.label}>TÍTULO *</Text>
          <TextInput value={formulario.titulo} onFocus={(event) => enfocarCampo('titulo', event)} onBlur={() => setFocusedField(null)} onChangeText={(value) => actualizarCampo('titulo', value)} style={[styles.input, focusedField === 'titulo' && styles.inputFocused]} placeholder="Título del libro" placeholderTextColor={Theme.colors.textTertiary} />
          <Text style={styles.label}>AUTOR</Text>
          <TextInput value={formulario.autor} onFocus={(event) => enfocarCampo('autor', event)} onBlur={() => setFocusedField(null)} onChangeText={(value) => actualizarCampo('autor', value)} style={[styles.input, focusedField === 'autor' && styles.inputFocused]} placeholder="Autor" placeholderTextColor={Theme.colors.textTertiary} />
          <Text style={styles.label}>PÁGINAS TOTALES</Text>
          <TextInput value={formulario.paginas_totales} onFocus={(event) => enfocarCampo('paginas', event)} onBlur={() => setFocusedField(null)} onChangeText={(value) => actualizarCampo('paginas_totales', value.replace(/\D/g, ''))} style={[styles.input, focusedField === 'paginas' && styles.inputFocused]} keyboardType="number-pad" placeholder="Cantidad de páginas" placeholderTextColor={Theme.colors.textTertiary} />
        </View>
        <PremiumButton
          style={styles.primaryButton}
          label="GUARDAR LIBRO"
          onPress={guardarLibro}
          disabled={saving}
        >
          {saving ? <ActivityIndicator color={Theme.colors.textPrimary} /> : <Text style={styles.primaryText}>GUARDAR LIBRO</Text>}
        </PremiumButton>
        {confirmando ? <Pressable style={styles.secondaryButton} onPress={limpiarEscaner}><Text style={styles.secondaryText}>DESCARTAR Y ESCANEAR</Text></Pressable> : null}
      </ScrollView>
    );
  }

  function ContenidoEscaner() {
    if (!permission) return <View style={styles.center}><ActivityIndicator color={Theme.colors.accent} /></View>;
    if (!permission.granted) {
      return <View style={styles.center}><Ionicons name="camera-outline" size={56} color={Theme.colors.accent} /><Text style={styles.permissionTitle}>Permiso de cámara</Text><Text style={styles.help}>La cámara solo se utiliza para leer el ISBN.</Text><PremiumButton style={styles.primaryButton} label="CONCEDER PERMISO" onPress={solicitarPermisoCamara} /></View>;
    }
    if (confirmando) return FormularioLibro({ permitePortadaLocal: false });

    return (
      <View style={styles.cameraContainer}>
        {isFocused && !loading ? (
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torchEnabled}
            zoom={0.05}
            onCameraReady={() => registrarCamaraDiagnostico({
              ready: true,
              mountError: '',
              lastEvent: 'camera_ready',
            })}
            onMountError={(event) => registrarCamaraDiagnostico({
              ready: false,
              mountError: event?.message || 'mount_error',
              lastEvent: 'mount_error',
            })}
            onBarcodeScanned={paused ? undefined : detectarISBN}
            barcodeScannerSettings={{ barcodeTypes: ['ean13'] }}
          />
        ) : null}
        <View style={styles.cameraOverlay}>
          {loading ? (
            <View style={styles.loadingBox}><ActivityIndicator size="large" color={Theme.colors.accent} /><Text style={styles.loadingText}>{mensaje}</Text></View>
          ) : (
            <>
              <View style={styles.scanFrame}><View style={styles.scanLine} /></View>
              <View style={styles.cameraActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={torchEnabled ? 'Apagar linterna' : 'Encender linterna'}
                  style={({ pressed }) => [styles.torchButton, torchEnabled && styles.torchButtonActive, pressed && styles.segmentPressed]}
                  onPress={() => setTorchEnabled((actual) => !actual)}
                >
                  <Ionicons name={torchEnabled ? 'flash' : 'flash-outline'} size={22} color={Theme.colors.textPrimary} />
                </Pressable>
              </View>
              <View style={styles.messageBox}>
                <Ionicons name="barcode-outline" size={23} color={Theme.colors.textPrimary} />
                <View style={styles.messageCopy}>
                  <Text style={styles.help}>{mensaje}</Text>
                  {codigoDetectado?.data ? (
                    <Text style={styles.detectedCode}>
                      {codigoDetectado.isbn || codigoDetectado.data} · {codigoDetectado.type}
                    </Text>
                  ) : null}
                </View>
              </View>
              <PanelDecisionEscaneo />
              <PanelDiagnosticoISBN />
            </>
          )}
        </View>
      </View>
    );
  }

  if (IS_PREVIEW) {
    return (
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <View style={styles.previewNotice}>
          <Ionicons name="construct-outline" size={21} color={Theme.colors.warning} />
          <Text style={styles.previewNoticeText}>El escáner está temporalmente en mantenimiento.</Text>
        </View>
        <View style={styles.body}>{FormularioLibro({ permitePortadaLocal: true })}</View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      {modo ? <View style={styles.segmented}>
        <Pressable style={({ pressed }) => [styles.segment, modo === 'escanear' && styles.segmentActive, pressed && styles.segmentPressed]} onPress={() => seleccionarModo('escanear')}><Ionicons name="barcode-outline" size={18} color={modo === 'escanear' ? Theme.colors.textPrimary : Theme.colors.textSecondary} /><Text style={[styles.segmentText, modo === 'escanear' && styles.segmentTextActive]}>ESCANEAR</Text></Pressable>
        <Pressable style={({ pressed }) => [styles.segment, modo === 'manual' && styles.segmentActive, pressed && styles.segmentPressed]} onPress={() => seleccionarModo('manual')}><Ionicons name="create-outline" size={18} color={modo === 'manual' ? Theme.colors.textPrimary : Theme.colors.textSecondary} /><Text style={[styles.segmentText, modo === 'manual' && styles.segmentTextActive]}>CARGA MANUAL</Text></Pressable>
      </View> : null}
      <View style={styles.body}>
        {modo === null ? (
          <View style={styles.modeChooser}>
            <Ionicons name="add-circle-outline" size={48} color={Theme.colors.accentInteractive} />
            <Text style={styles.chooserTitle}>¿Cómo quieres añadirlo?</Text>
            <Text style={styles.help}>La cámara solo se activará cuando elijas escanear.</Text>
            <Pressable style={styles.modeCard} onPress={() => seleccionarModo('escanear')}>
              <Ionicons name="barcode-outline" size={28} color={Theme.colors.accentInteractive} />
              <View style={styles.modeCopy}><Text style={styles.modeTitle}>Escanear</Text><Text style={styles.help}>Leer el ISBN con la cámara</Text></View>
              <Ionicons name="chevron-forward" size={20} color={Theme.colors.textTertiary} />
            </Pressable>
            <Pressable style={styles.modeCard} onPress={() => seleccionarModo('manual')}>
              <Ionicons name="create-outline" size={28} color={Theme.colors.accentInteractive} />
              <View style={styles.modeCopy}><Text style={styles.modeTitle}>Carga manual</Text><Text style={styles.help}>Completar los datos a mano</Text></View>
              <Ionicons name="chevron-forward" size={20} color={Theme.colors.textTertiary} />
            </Pressable>
          </View>
        ) : modo === 'escanear' ? ContenidoEscaner() : FormularioLibro({ permitePortadaLocal: true })}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Theme.colors.background },
  body: { flex: 1 },
  modeChooser: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Theme.spacing.md, padding: Theme.spacing.xl },
  chooserTitle: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.title, textAlign: 'center' },
  modeCard: { width: '100%', minHeight: 84, flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.md, padding: Theme.spacing.lg, marginTop: Theme.spacing.sm, backgroundColor: Theme.colors.surfaceElevated, borderWidth: 1, borderColor: Theme.colors.stroke, borderRadius: Theme.radii.lg },
  modeCopy: { flex: 1, alignItems: 'flex-start' },
  modeTitle: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.cardTitle },
  segmented: { flexDirection: 'row', padding: Theme.spacing.xs, margin: Theme.spacing.md, marginBottom: Theme.spacing.sm, backgroundColor: Theme.colors.surfaceElevated, borderWidth: 1, borderColor: Theme.colors.stroke, borderRadius: Theme.radii.md },
  segment: { flex: 1, minHeight: 44, flexDirection: 'row', gap: Theme.spacing.sm, alignItems: 'center', justifyContent: 'center', borderRadius: Theme.radii.sm },
  segmentActive: { backgroundColor: Theme.colors.accent },
  segmentPressed: { opacity: 0.78 },
  segmentText: { color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.label },
  segmentTextActive: { color: Theme.colors.textPrimary },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Theme.spacing.lg, padding: Theme.spacing.xxxl },
  permissionTitle: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.editorialBold, ...Theme.typography.title },
  cameraContainer: { flex: 1, backgroundColor: Theme.colors.background },
  cameraOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Theme.spacing.xxl, backgroundColor: Theme.colors.transparent },
  scanFrame: { width: '100%', maxWidth: 330, height: 190, justifyContent: 'center', borderWidth: 2, borderColor: Theme.colors.accent, borderRadius: Theme.radii.md },
  scanLine: { height: 2, marginHorizontal: Theme.spacing.lg, backgroundColor: Theme.colors.accentBright },
  cameraActions: { width: '100%', maxWidth: 330, flexDirection: 'row', justifyContent: 'flex-end', marginTop: Theme.spacing.md },
  torchButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: Theme.colors.overlay, borderWidth: 1, borderColor: Theme.colors.strokeStrong, borderRadius: Theme.radii.pill },
  torchButtonActive: { backgroundColor: Theme.colors.accentPressed, borderColor: Theme.colors.accentStroke },
  messageBox: { flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.sm, padding: Theme.spacing.lg, marginTop: Theme.spacing.xl, backgroundColor: Theme.colors.overlay, borderWidth: 1, borderColor: Theme.colors.strokeStrong, borderRadius: Theme.radii.sm },
  messageCopy: { flexShrink: 1, gap: Theme.spacing.xs },
  detectedCode: { color: Theme.colors.accentBright, fontFamily: Theme.typography.families.interfaceMedium, ...Theme.typography.label, textAlign: 'center' },
  decisionPanel: { width: '100%', maxWidth: 360, alignItems: 'center', gap: Theme.spacing.sm, padding: Theme.spacing.lg, marginTop: Theme.spacing.md, backgroundColor: Theme.colors.overlay, borderWidth: 1, borderColor: Theme.colors.accentStroke, borderRadius: Theme.radii.md },
  decisionTitle: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.cardTitle, textAlign: 'center' },
  decisionText: { color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interface, ...Theme.typography.body, textAlign: 'center' },
  candidateISBN: { color: Theme.colors.accentInteractive, fontFamily: Theme.typography.families.interfaceSemiBold, fontSize: 28, letterSpacing: 1.4, textAlign: 'center' },
  confirmSearchButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Theme.spacing.sm, alignSelf: 'stretch', paddingHorizontal: Theme.spacing.lg, backgroundColor: Theme.colors.accentInteractive, borderRadius: Theme.radii.md },
  warningSearchButton: { backgroundColor: Theme.colors.warning },
  confirmSearchText: { color: Theme.colors.background, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.button },
  decisionActions: { width: '100%', flexDirection: 'row', gap: Theme.spacing.sm },
  secondaryButtonCompact: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Theme.spacing.sm, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.strokeStrong, borderRadius: Theme.radii.md },
  diagnosticPanel: { width: '100%', maxWidth: 360, gap: 3, padding: Theme.spacing.sm, marginTop: Theme.spacing.sm, marginBottom: Theme.spacing.sm, backgroundColor: Theme.colors.overlay, borderWidth: 1, borderColor: Theme.colors.accentStroke, borderRadius: Theme.radii.sm },
  diagnosticTitle: { color: Theme.colors.accentBright, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.label },
  diagnosticText: { color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interface, fontSize: 10, lineHeight: 14 },
  loadingBox: { alignItems: 'center', gap: Theme.spacing.lg, padding: Theme.spacing.xxl, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.stroke, borderRadius: Theme.radii.md },
  loadingText: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interface, ...Theme.typography.body, textAlign: 'center' },
  help: { color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interface, ...Theme.typography.body, textAlign: 'center' },
  formScroll: { flex: 1 },
  formContent: { flexGrow: 1, alignItems: 'center', padding: Theme.spacing.lg, paddingBottom: Theme.spacing.xxxl },
  cover: { width: 130, height: 190, marginBottom: Theme.spacing.md, borderRadius: Theme.radii.sm, backgroundColor: Theme.colors.surface },
  placeholder: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.colors.stroke },
  card: { width: '100%', padding: Theme.spacing.lg, marginTop: Theme.spacing.md, backgroundColor: Theme.colors.surfaceElevated, borderWidth: 1, borderColor: Theme.colors.stroke, borderRadius: Theme.radii.lg },
  label: { color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interfaceMedium, ...Theme.typography.label, marginTop: Theme.spacing.md, marginBottom: Theme.spacing.sm },
  input: { minHeight: 48, paddingHorizontal: Theme.spacing.md, color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interface, ...Theme.typography.body, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.stroke, borderRadius: Theme.radii.md },
  inputFocused: { backgroundColor: Theme.colors.surfacePressed, borderColor: Theme.colors.accentStroke },
  isbnRow: { flexDirection: 'row', alignItems: 'stretch', gap: Theme.spacing.sm },
  isbnInput: { flex: 1 },
  isbnSearchButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.strokeStrong, borderRadius: Theme.radii.md },
  primaryButton: { width: '100%', marginTop: Theme.spacing.lg },
  primaryText: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.button },
  secondaryButton: { minHeight: 44, flexDirection: 'row', gap: Theme.spacing.sm, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', paddingHorizontal: Theme.spacing.lg, marginTop: Theme.spacing.sm, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.strokeStrong, borderRadius: Theme.radii.md },
  coverActions: { width: '100%', flexDirection: 'row', gap: Theme.spacing.sm },
  coverAction: { flex: 1, marginTop: Theme.spacing.sm },
  secondaryText: { color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interfaceMedium, ...Theme.typography.label },
  disabled: { opacity: 0.55 },
  previewNotice: { flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.sm, padding: Theme.spacing.lg, margin: Theme.spacing.md, marginBottom: 0, backgroundColor: Theme.colors.surfaceElevated, borderWidth: 1, borderColor: Theme.colors.strokeStrong, borderRadius: Theme.radii.md },
  previewNoticeText: { flex: 1, color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interface, ...Theme.typography.body },
});
