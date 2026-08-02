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
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  asignarEtiquetaALibro,
  actualizarLibro,
  crearEtiqueta,
  eliminarLibro,
  obtenerEtiquetas,
  obtenerEtiquetasDeLibro,
  obtenerLibroPorId,
  quitarEtiquetaDelLibro,
} from '../../database';
import {
  descartarPortadaTemporal,
  obtenerFeedbackPortada,
  optimizarYGuardarPortada,
  pegarPortadaDesdePortapapeles,
  PortadaError,
} from '../../portadas';
import { Theme } from '../../constants/theme';
import { PremiumButton, PremiumCard } from '../../components/PremiumUI';
import BookReadingCenter from '../../components/BookReadingCenter';
import { useKeyboardAwareScroll } from '../../hooks/useKeyboardAwareScroll';

const ESTADOS = ['quiero leer', 'leyendo', 'terminado', 'abandonado'];
const VALORACIONES = [1, 2, 3, 4, 5];

function fechaLocalISO(fecha = new Date()) {
  return new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function normalizarCalificacion(valor) {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero >= 1 && numero <= 5 ? numero : null;
}

function RatingStars({ value, editable = false, onChange }) {
  const calificacion = normalizarCalificacion(value);
  const texto = calificacion ? `${calificacion} de 5 estrellas` : 'Sin valorar';

  return (
    <View style={styles.ratingBlock} accessibilityLabel={`Valoración: ${texto}`}>
      <View style={styles.ratingRow}>
        {VALORACIONES.map((valor) => {
          const seleccionada = Boolean(calificacion && valor <= calificacion);
          const iconName = seleccionada ? 'star' : 'star-outline';
          const iconColor = seleccionada ? Theme.colors.accentInteractive : Theme.colors.textTertiary;
          if (!editable) {
            return (
              <View key={valor} style={styles.ratingStarStatic}>
                <Ionicons name={iconName} size={24} color={iconColor} />
              </View>
            );
          }
          return (
            <Pressable
              key={valor}
              onPress={() => onChange?.(valor)}
              style={({ pressed }) => [styles.ratingStarButton, pressed && styles.ratingStarPressed]}
              accessibilityRole="button"
              accessibilityLabel={`Valorar con ${valor} de 5 estrellas`}
              accessibilityState={{ selected: calificacion === valor }}
            >
              <Ionicons name={iconName} size={26} color={iconColor} />
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.ratingHelper}>{texto}</Text>
    </View>
  );
}

function numeroSeguro(valor) {
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

function calcularProgreso(libro) {
  const total = numeroSeguro(libro?.paginas_totales);
  const actual = numeroSeguro(libro?.pagina_actual) ?? 0;
  if (!total || total <= 0) {
    return {
      actual: Math.max(0, actual),
      total: null,
      porcentaje: libro?.estado === 'terminado' ? 100 : null,
      ratio: libro?.estado === 'terminado' ? 1 : 0,
      restante: null,
      texto: 'Extensión no registrada',
    };
  }
  const actualLimitado = libro?.estado === 'terminado'
    ? total
    : Math.min(total, Math.max(0, actual));
  const ratio = Math.min(1, Math.max(0, actualLimitado / total));
  return {
    actual: actualLimitado,
    total,
    porcentaje: Math.round(ratio * 100),
    ratio,
    restante: Math.max(0, total - actualLimitado),
    texto: `${actualLimitado} / ${total} páginas`,
  };
}

function InfoRow({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value || 'No registrado'}</Text>
    </View>
  );
}

function ProgressSummary({ libro, compact = false }) {
  const progreso = calcularProgreso(libro);
  const porcentajeTexto = progreso.porcentaje == null ? '—' : `${progreso.porcentaje}%`;
  return (
    <View style={[styles.progressSummary, compact && styles.progressSummaryCompact]}>
      <View style={styles.progressHeaderRow}>
        <Text style={styles.progressLabel}>Progreso</Text>
        <Text style={styles.progressPercent}>{porcentajeTexto}</Text>
      </View>
      <View
        style={styles.progressTrack}
        accessibilityRole="progressbar"
        accessibilityLabel={`Progreso de lectura: ${porcentajeTexto}`}
      >
        <View style={[styles.progressFill, { width: `${Math.round(progreso.ratio * 100)}%` }]} />
      </View>
      <View style={styles.progressMetaRow}>
        <Text style={styles.progressMeta}>{progreso.texto}</Text>
        <Text style={styles.progressMeta}>
          {progreso.restante == null ? 'Sin total' : `${progreso.restante} restantes`}
        </Text>
      </View>
    </View>
  );
}

function ReadingActionPanel({ busy, onStart, onViewCenter }) {
  return (
    <View style={styles.readingActionPanel}>
      <View style={styles.readingActionCopy}>
        <Text style={styles.readingActionTitle}>Lectura activa</Text>
        <Text style={styles.readingActionHelp}>Inicia un cronómetro real o revisa el centro sin modificar datos.</Text>
      </View>
      <View style={styles.readingActionButtons}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Iniciar sesión de lectura"
          accessibilityHint="Crea una sesión de lectura real para este libro"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={onStart}
          style={({ pressed }) => [styles.inlinePrimaryAction, pressed && styles.inlinePrimaryActionPressed, busy && styles.disabled]}
        >
          <Ionicons name="play" size={17} color={Theme.colors.background} />
          <Text style={styles.inlinePrimaryText}>Iniciar sesión de lectura</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ver centro de lectura"
          accessibilityHint="Desplaza la pantalla hasta las sesiones, fechas e historial"
          onPress={onViewCenter}
          style={({ pressed }) => [styles.inlineSecondaryAction, pressed && styles.inlineSecondaryActionPressed]}
        >
          <Text style={styles.inlineSecondaryText}>Ver centro de lectura</Text>
          <Ionicons name="arrow-down" size={16} color={Theme.colors.accentBright} />
        </Pressable>
      </View>
    </View>
  );
}

function CompactSessionController({
  busy,
  elapsedLabel,
  isPaused,
  onPause,
  onResume,
  onStop,
  safeBottom,
}) {
  const statusText = isPaused ? 'Sesión pausada' : 'Sesión en curso';
  const primaryText = isPaused ? 'Reanudar' : 'Pausar';
  const primaryLabel = isPaused ? 'Reanudar sesión de lectura' : 'Pausar sesión de lectura';
  const primaryHint = isPaused
    ? 'Continúa la misma sesión pausada'
    : 'Congela el tiempo efectivo sin cerrar la sesión';
  return (
    <View
      testID="book-session-compact-controller"
      accessibilityRole="summary"
      accessibilityLabel={`${statusText}. Tiempo de lectura ${elapsedLabel}`}
      style={[styles.sessionDock, { paddingBottom: Theme.spacing.md + safeBottom }]}
    >
      <View style={styles.sessionDockCopy}>
        <Text style={styles.sessionDockStatus}>{statusText}</Text>
        <Text style={styles.sessionDockTime}>{elapsedLabel}</Text>
      </View>
      <View style={styles.sessionDockActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={primaryLabel}
          accessibilityHint={primaryHint}
          accessibilityState={{ disabled: busy, selected: isPaused }}
          disabled={busy}
          onPress={isPaused ? onResume : onPause}
          style={({ pressed }) => [styles.sessionDockPrimary, pressed && styles.sessionDockPrimaryPressed, busy && styles.disabled]}
        >
          <Text style={styles.sessionDockPrimaryText}>{primaryText}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Detener sesión de lectura"
          accessibilityHint="Abre el flujo de cierre sin descartar automáticamente la sesión"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={onStop}
          style={({ pressed }) => [styles.sessionDockSecondary, pressed && styles.sessionDockSecondaryPressed, busy && styles.disabled]}
        >
          <Text style={styles.sessionDockSecondaryText}>Detener</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function LibroDetalleScreen() {
  const { scrollRef, keyboardHeight, onInputFocus, onScroll } = useKeyboardAwareScroll();
  const safeAreaInsets = useSafeAreaInsets();
  const isMountedRef = useRef(false);
  const portadaTemporalRef = useRef(null);
  const isProcessingTagsRef = useRef(false);
  const libroPersistidoRef = useRef(null);
  const centroLecturaYRef = useRef(0);
  const readingCenterRef = useRef(null);
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [libro, setLibro] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editando, setEditando] = useState(false);
  const [etiquetas, setEtiquetas] = useState([]);
  const [etiquetasAsignadas, setEtiquetasAsignadas] = useState(new Set());
  const [nuevaEtiqueta, setNuevaEtiqueta] = useState('');
  const [procesandoEtiquetas, setProcesandoEtiquetas] = useState(false);
  const [readingSession, setReadingSession] = useState({
    active: null,
    busy: false,
    elapsed: 0,
    elapsedLabel: '00:00',
    isPaused: false,
  });

  const cargarLibro = useCallback(async (isActive = () => isMountedRef.current) => {
    if (isActive()) setLoading(true);
    try {
      const encontrado = await obtenerLibroPorId(id);
      if (!encontrado) {
        if (!isActive()) return;
        Alert.alert('Libro no encontrado', 'Este libro ya no existe en la biblioteca.', [
          { text: 'Volver', onPress: () => router.back() },
        ]);
        return;
      }
      const [todasLasEtiquetas, etiquetasDelLibro] = await Promise.all([
        obtenerEtiquetas(),
        obtenerEtiquetasDeLibro(encontrado.uuid),
      ]);
      if (!isActive()) return;
      setLibro({
        ...encontrado,
        paginas_totales: encontrado.paginas_totales == null ? '' : String(encontrado.paginas_totales),
        pagina_actual: String(encontrado.pagina_actual ?? 0),
        calificacion: normalizarCalificacion(encontrado.calificacion),
        notas: encontrado.notas || '',
      });
      libroPersistidoRef.current = encontrado;
      setEtiquetas(todasLasEtiquetas);
      setEtiquetasAsignadas(new Set(etiquetasDelLibro.map((etiqueta) => etiqueta.uuid)));
    } catch (error) {
      console.error(error);
      if (isActive()) Alert.alert('Error', 'No se pudo cargar la ficha del libro.');
    } finally {
      if (isActive()) setLoading(false);
    }
  }, [id, router]);

  useFocusEffect(useCallback(() => {
    let isMounted = true;
    isMountedRef.current = true;
    cargarLibro(() => isMounted);
    return () => {
      isMounted = false;
      isMountedRef.current = false;
      descartarPortadaTemporal(portadaTemporalRef.current);
      portadaTemporalRef.current = null;
    };
  }, [cargarLibro]));

  function cambiarCampo(campo, valor) {
    setLibro((actual) => ({ ...actual, [campo]: valor }));
  }

  function mantenerInputVisible(event, extraOffset = 110) {
    onInputFocus(event, Math.max(24, extraOffset - 86));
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
        quality: 0.9,
      });
      if (resultado.canceled) return;
      const portada = await optimizarYGuardarPortada(resultado.assets[0].uri, { temporal: true });
      descartarPortadaTemporal(portadaTemporalRef.current);
      portadaTemporalRef.current = portada;
      cambiarCampo('portada_url', portada);
    } catch (error) {
      console.error(error);
      const feedback = obtenerFeedbackPortada(error, 'Portada no disponible');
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
      cambiarCampo('portada_url', portada);
    } catch (error) {
      console.error(error);
      const feedback = obtenerFeedbackPortada(error, 'No se pudo pegar la portada');
      Alert.alert(feedback.titulo, feedback.mensaje);
    }
  }

  async function guardar(options = {}) {
    const { fechasConfirmadas = false, fechaFin = libro.fecha_fin } = options?.nativeEvent ? {} : options;
    const paginaActual = Number(libro.pagina_actual);
    const paginasTotales = libro.paginas_totales === '' ? null : Number(libro.paginas_totales);
    if (!libro.titulo.trim()) {
      Alert.alert('Falta el título', 'El título es obligatorio.');
      return;
    }
    if (!Number.isInteger(paginaActual) || paginaActual < 0) {
      Alert.alert('Progreso inválido', 'La página actual debe ser un número entero mayor o igual a cero.');
      return;
    }
    if (paginasTotales !== null && (!Number.isInteger(paginasTotales) || paginasTotales < 0)) {
      Alert.alert('Páginas inválidas', 'Las páginas totales deben ser un número entero mayor o igual a cero.');
      return;
    }
    if (paginasTotales !== null && paginaActual > paginasTotales) {
      Alert.alert('Progreso inválido', 'La página actual no puede superar las páginas totales.');
      return;
    }
    const original = libroPersistidoRef.current;
    if (!fechasConfirmadas && original?.estado !== 'terminado' && libro.estado === 'terminado') {
      const fechaSugerida = libro.fecha_fin || fechaLocalISO();
      Alert.alert(
        'Marcar como terminado',
        `Se registrará ${fechaSugerida} como fecha de finalización. Puedes cambiarla en el campo de fechas antes de confirmar.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Confirmar', onPress: () => guardar({ fechasConfirmadas: true, fechaFin: fechaSugerida }) },
        ]
      );
      return;
    }
    if (!fechasConfirmadas && original?.estado === 'terminado' && libro.estado !== 'terminado') {
      Alert.alert(
        'Posible relectura',
        'Este libro ya tiene una lectura finalizada. ¿Quieres conservar esa fecha como registro histórico?',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Quitar fecha', style: 'destructive', onPress: () => guardar({ fechasConfirmadas: true, fechaFin: null }) },
          { text: 'Conservar', onPress: () => guardar({ fechasConfirmadas: true, fechaFin: original.fecha_fin }) },
        ]
      );
      return;
    }

    setSaving(true);
    try {
      await actualizarLibro(id, {
        titulo: libro.titulo,
        autor: libro.autor,
        paginas_totales: paginasTotales,
        pagina_actual: paginaActual,
        estado: libro.estado,
        calificacion: normalizarCalificacion(libro.calificacion),
        notas: libro.notas,
        portada_url: libro.portada_url || null,
        fecha_inicio_lectura: libro.fecha_inicio_lectura || null,
        fecha_fin: fechaFin || null,
      });
      Alert.alert('Crónica guardada', 'Los cambios fueron guardados en el dispositivo.');
      portadaTemporalRef.current = null;
      await cargarLibro();
      if (isMountedRef.current) setEditando(false);
    } catch (error) {
      console.error(error);
      if (isMountedRef.current) {
        if (error?.codigo) {
          const feedback = obtenerFeedbackPortada(error, 'No se pudo guardar la portada');
          Alert.alert(feedback.titulo, feedback.mensaje);
        } else {
          Alert.alert('No se pudo guardar', error.message || 'Ocurrió un error al actualizar el libro.');
        }
      }
    } finally {
      if (isMountedRef.current) setSaving(false);
    }
  }

  async function cancelarEdicion() {
    descartarPortadaTemporal(portadaTemporalRef.current);
    portadaTemporalRef.current = null;
    setEditando(false);
    await cargarLibro();
  }

  async function alternarEtiqueta(etiqueta) {
    if (isProcessingTagsRef.current) return;
    isProcessingTagsRef.current = true;
    setProcesandoEtiquetas(true);
    try {
      if (etiquetasAsignadas.has(etiqueta.uuid)) {
        await quitarEtiquetaDelLibro(libro.uuid, etiqueta.uuid);
        if (isMountedRef.current) {
          setEtiquetasAsignadas((actuales) => {
            const siguientes = new Set(actuales);
            siguientes.delete(etiqueta.uuid);
            return siguientes;
          });
        }
      } else {
        await asignarEtiquetaALibro(libro.uuid, etiqueta.uuid);
        if (isMountedRef.current) {
          setEtiquetasAsignadas((actuales) => new Set(actuales).add(etiqueta.uuid));
        }
      }
    } catch (error) {
      console.error(error);
      if (isMountedRef.current) {
        Alert.alert('No se pudo actualizar la etiqueta', error.message || 'Inténtalo nuevamente.');
      }
    } finally {
      isProcessingTagsRef.current = false;
      if (isMountedRef.current) setProcesandoEtiquetas(false);
    }
  }

  async function agregarEtiqueta() {
    const nombre = nuevaEtiqueta.trim();
    if (!nombre || isProcessingTagsRef.current) return;
    isProcessingTagsRef.current = true;
    setProcesandoEtiquetas(true);
    try {
      const etiqueta = await crearEtiqueta(nombre);
      await asignarEtiquetaALibro(libro.uuid, etiqueta.uuid);
      const todasLasEtiquetas = await obtenerEtiquetas();
      if (!isMountedRef.current) return;
      setEtiquetas(todasLasEtiquetas);
      setEtiquetasAsignadas((actuales) => new Set(actuales).add(etiqueta.uuid));
      setNuevaEtiqueta('');
    } catch (error) {
      console.error(error);
      if (isMountedRef.current) {
        Alert.alert('No se pudo crear la etiqueta', error.message || 'Inténtalo nuevamente.');
      }
    } finally {
      isProcessingTagsRef.current = false;
      if (isMountedRef.current) setProcesandoEtiquetas(false);
    }
  }

  function confirmarEliminacion() {
    Alert.alert(
      'Eliminar libro',
      `¿Quieres eliminar “${libro.titulo}”? Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await eliminarLibro(id);
              router.replace('/');
            } catch (error) {
              console.error(error);
              Alert.alert('No se pudo eliminar', 'El libro permanece en la biblioteca.');
            }
          },
        },
      ]
    );
  }

  const actualizarEstadoSesionLectura = useCallback((estado) => {
    setReadingSession(estado);
  }, []);

  function verCentroLectura() {
    scrollRef.current?.scrollTo({ y: centroLecturaYRef.current, animated: true });
  }

  function iniciarSesionDesdeResumen() {
    readingCenterRef.current?.startSession();
  }

  function pausarSesionDesdeControl() {
    readingCenterRef.current?.pauseSession();
  }

  function reanudarSesionDesdeControl() {
    readingCenterRef.current?.resumeSession();
  }

  function detenerSesionDesdeControl() {
    readingCenterRef.current?.stopSession();
  }

  if (loading || !libro) {
    return <View style={styles.center}><ActivityIndicator size="large" color={Theme.colors.accentBright} /></View>;
  }

  const etiquetasAsignadasVisibles = etiquetas.filter((etiqueta) => etiquetasAsignadas.has(etiqueta.uuid));
  const mostrarControlSesion = !editando && Boolean(readingSession.active);
  const paddingInferiorContenido = (
    editando
      ? 164
      : mostrarControlSesion
        ? 128 + safeAreaInsets.bottom
        : Theme.spacing.xxxl
  ) + (Platform.OS === 'android' ? keyboardHeight : 0);

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.topBarButton, pressed && styles.topBarButtonPressed]}
          accessibilityRole="button"
          accessibilityLabel="Volver a Biblioteca"
        >
          <Ionicons name="chevron-back" size={24} color={Theme.colors.textPrimary} />
        </Pressable>
        <View style={styles.topBarCopy}>
          <Text style={styles.screenEyebrow}>{editando ? 'Modo edición' : 'Ficha del libro'}</Text>
          <Text style={styles.screenTitle} numberOfLines={1}>{libro.titulo}</Text>
        </View>
        <Pressable
          onPress={editando ? cancelarEdicion : () => setEditando(true)}
          disabled={saving}
          style={({ pressed }) => [styles.topBarAction, pressed && styles.topBarButtonPressed, saving && styles.disabled]}
          accessibilityRole="button"
          accessibilityLabel={editando ? 'Cancelar edición' : 'Editar libro'}
        >
          <Ionicons name={editando ? 'close' : 'create-outline'} size={21} color={Theme.colors.accentBright} />
        </Pressable>
      </View>
      <ScrollView
        testID="book-detail-scroll"
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: paddingInferiorContenido },
        ]}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
      >
        <PremiumCard style={styles.heroCard}>
          <View style={styles.heroLayout}>
            {libro.portada_url ? (
              <Image source={{ uri: libro.portada_url }} style={styles.cover} accessibilityLabel="Portada del libro" />
            ) : (
              <View style={[styles.cover, styles.placeholder]} accessibilityLabel="Portada del libro">
                <Ionicons name="book-outline" size={58} color={Theme.colors.textTertiary} />
              </View>
            )}
            <View style={styles.heroCopy}>
              <View style={styles.statusBadge} accessibilityRole="text" accessibilityLabel={`Estado: ${libro.estado}`}>
                <View style={styles.statusDot} />
                <Text style={styles.statusText}>{libro.estado}</Text>
              </View>
              <Text style={styles.museumTitle}>{libro.titulo}</Text>
              <Text style={styles.museumAuthor}>{libro.autor || 'Autor desconocido'}</Text>
              {!editando ? (
                <>
                  <ProgressSummary libro={libro} compact />
                  <View style={styles.heroRating}>
                    <Text style={styles.smallSectionTitle}>Valoración</Text>
                    <RatingStars value={libro.calificacion} />
                  </View>
                </>
              ) : null}
            </View>
          </View>
        </PremiumCard>

        {editando ? <View style={styles.coverActions}>
          <Pressable
            style={styles.coverButton}
            onPress={seleccionarPortada}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel="Cambiar portada desde galería"
            accessibilityState={{ disabled: saving }}
          >
          <Ionicons name="image-outline" size={18} color={Theme.colors.textSecondary} />
            <Text style={styles.coverButtonText}>GALERÍA</Text>
          </Pressable>
          <Pressable
            style={styles.coverButton}
            onPress={pegarPortada}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel="Pegar imagen de portada"
            accessibilityState={{ disabled: saving }}
          >
          <Ionicons name="clipboard-outline" size={18} color={Theme.colors.textSecondary} />
            <Text style={styles.coverButtonText}>PEGAR IMAGEN</Text>
          </Pressable>
        </View> : null}

        {!editando ? (
          <>
            <PremiumCard style={styles.card}>
              <Text style={styles.sectionTitle}>Resumen</Text>
              <Text style={styles.notesText}>{libro.notas || 'Todavía no escribiste notas para este libro.'}</Text>
            </PremiumCard>
            <PremiumCard style={styles.card}>
              <Text style={styles.sectionTitle}>Progreso</Text>
              <ProgressSummary libro={libro} />
              {!readingSession.active ? (
                <ReadingActionPanel
                  busy={readingSession.busy}
                  onStart={iniciarSesionDesdeResumen}
                  onViewCenter={verCentroLectura}
                />
              ) : null}
            </PremiumCard>
            <PremiumCard style={styles.ratingCard}>
              <Text style={styles.sectionTitle}>Valoración</Text>
              <RatingStars value={libro.calificacion} />
            </PremiumCard>
            <View
              style={styles.readingCenterSection}
              onLayout={(event) => { centroLecturaYRef.current = event.nativeEvent.layout.y; }}
            >
              <Text style={styles.sectionTitle}>Centro de lectura</Text>
              <Text style={styles.sectionHelp}>Sesiones, fechas, historial y ritmo sin perder el contexto de este libro.</Text>
              <BookReadingCenter
                ref={readingCenterRef}
                book={libro}
                onReload={cargarLibro}
                onSessionStateChange={actualizarEstadoSesionLectura}
              />
            </View>
            <PremiumCard style={styles.card}>
              <Text style={styles.sectionTitle}>Notas</Text>
              <Text style={[styles.notesText, !libro.notas && styles.emptyNotes]}>
                {libro.notas || 'Todavía no hay notas guardadas para este libro.'}
              </Text>
            </PremiumCard>
            <PremiumCard style={styles.card}>
              <Text style={styles.sectionTitle}>Etiquetas</Text>
              {etiquetasAsignadasVisibles.length ? (
                <View style={styles.tags}>
                  {etiquetasAsignadasVisibles.map((etiqueta) => (
                    <View key={etiqueta.uuid} style={[styles.tagChip, styles.tagChipActive]}>
                      <Text style={[styles.tagText, styles.tagTextActive]}>{etiqueta.nombre}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.emptyNotes}>Sin etiquetas asignadas.</Text>
              )}
            </PremiumCard>
            <PremiumCard style={styles.card}>
              <Text style={styles.sectionTitle}>Información del libro</Text>
              <InfoRow label="ISBN" value={libro.isbn} />
              <InfoRow label="Páginas" value={libro.paginas_totales ? String(libro.paginas_totales) : null} />
              <InfoRow label="Agregado" value={String(libro.fecha_agregado || '').slice(0, 10)} />
            </PremiumCard>
          </>
        ) : null}

        {editando ? <>
        <PremiumCard style={styles.card}>
          <Text style={styles.label}>TÍTULO</Text>
          <TextInput value={libro.titulo} onFocus={mantenerInputVisible} onChangeText={(value) => cambiarCampo('titulo', value)} style={styles.input} placeholderTextColor={Theme.colors.textTertiary} />
          <Text style={styles.label}>AUTOR</Text>
          <TextInput value={libro.autor || ''} onFocus={mantenerInputVisible} onChangeText={(value) => cambiarCampo('autor', value)} style={styles.input} placeholder="Autor desconocido" placeholderTextColor={Theme.colors.textTertiary} />
          <Text style={styles.label}>PÁGINAS TOTALES</Text>
          <TextInput value={libro.paginas_totales} onFocus={mantenerInputVisible} onChangeText={(value) => cambiarCampo('paginas_totales', value.replace(/\D/g, ''))} style={styles.input} keyboardType="number-pad" placeholder="Sin especificar" placeholderTextColor={Theme.colors.textTertiary} />
        </PremiumCard>

        <PremiumCard style={styles.card}>
          <Text style={styles.sectionTitle}>Estado de lectura</Text>
          <View style={styles.states}>
            {ESTADOS.map((estado) => (
              <Pressable
                key={estado}
                onPress={() => {
                  cambiarCampo('estado', estado);
                  if (estado === 'terminado' && !libro.fecha_fin) cambiarCampo('fecha_fin', fechaLocalISO());
                }}
                style={[styles.stateButton, libro.estado === estado && styles.stateButtonActive]}
                accessibilityRole="button"
                accessibilityLabel={`Cambiar estado a ${estado}`}
                accessibilityState={{ selected: libro.estado === estado }}
              >
                <Text style={[styles.stateText, libro.estado === estado && styles.stateTextActive]}>{estado}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.label}>PÁGINA ACTUAL</Text>
          <TextInput value={libro.pagina_actual} onFocus={mantenerInputVisible} onChangeText={(value) => cambiarCampo('pagina_actual', value.replace(/\D/g, ''))} style={styles.input} keyboardType="number-pad" />
          <Text style={styles.label}>VALORACIÓN</Text>
          <RatingStars value={libro.calificacion} editable onChange={(value) => cambiarCampo('calificacion', value)} />
          {normalizarCalificacion(libro.calificacion) ? (
            <Pressable
              onPress={() => cambiarCampo('calificacion', null)}
              style={({ pressed }) => [styles.clearRatingButton, pressed && styles.ratingStarPressed]}
              accessibilityRole="button"
              accessibilityLabel="Quitar valoración"
            >
              <Text style={styles.clearRatingText}>QUITAR VALORACIÓN</Text>
            </Pressable>
          ) : null}
          <Text style={styles.label}>FECHA DE INICIO (AAAA-MM-DD)</Text>
          <TextInput value={libro.fecha_inicio_lectura || ''} onFocus={mantenerInputVisible} onChangeText={(value) => cambiarCampo('fecha_inicio_lectura', value)} style={styles.input} placeholder="No registrada" placeholderTextColor={Theme.colors.textTertiary} />
          <Text style={styles.label}>FECHA DE FINALIZACIÓN (AAAA-MM-DD)</Text>
          <TextInput value={libro.fecha_fin || ''} onFocus={mantenerInputVisible} onChangeText={(value) => cambiarCampo('fecha_fin', value)} style={styles.input} placeholder="En lectura" placeholderTextColor={Theme.colors.textTertiary} />
          <Text style={styles.label}>NOTAS PERSONALES</Text>
          <TextInput value={libro.notas} onFocus={(event) => mantenerInputVisible(event, 150)} onChangeText={(value) => cambiarCampo('notas', value)} style={[styles.input, styles.notes]} multiline textAlignVertical="top" placeholder="Escribe aquí tu crónica…" placeholderTextColor={Theme.colors.textTertiary} />
        </PremiumCard>

        <PremiumCard style={styles.card}>
          <Text style={styles.sectionTitle}>Etiquetas</Text>
          <Text style={styles.tagHelp}>Organiza este libro y úsalo después como filtro en la biblioteca.</Text>
          <View style={styles.tags}>
            {etiquetas.map((etiqueta) => {
              const asignada = etiquetasAsignadas.has(etiqueta.uuid);
              return (
                <Pressable
                  key={etiqueta.uuid}
                  onPress={() => alternarEtiqueta(etiqueta)}
                  disabled={procesandoEtiquetas}
                  style={[styles.tagChip, asignada && styles.tagChipActive]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: asignada, disabled: procesandoEtiquetas }}
                >
                  {asignada ? <Ionicons name="checkmark" size={15} color={Theme.colors.accentInteractive} /> : null}
                  <Text style={[styles.tagText, asignada && styles.tagTextActive]}>{etiqueta.nombre}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.newTagRow}>
            <TextInput
              value={nuevaEtiqueta}
              onChangeText={setNuevaEtiqueta}
              onFocus={mantenerInputVisible}
              onSubmitEditing={agregarEtiqueta}
              editable={!procesandoEtiquetas}
              returnKeyType="done"
              maxLength={40}
              style={[styles.input, styles.newTagInput]}
              placeholder="Nueva etiqueta"
              placeholderTextColor={Theme.colors.placeholder}
              accessibilityLabel="Nombre de la nueva etiqueta"
            />
            <Pressable
              onPress={agregarEtiqueta}
              disabled={!nuevaEtiqueta.trim() || procesandoEtiquetas}
              style={({ pressed }) => [
                styles.addTagButton,
                (!nuevaEtiqueta.trim() || procesandoEtiquetas) && styles.disabled,
                pressed && styles.addTagButtonPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Crear y asignar etiqueta"
            >
              {procesandoEtiquetas
                ? <ActivityIndicator size="small" color={Theme.colors.textPrimary} />
                : <Ionicons name="add" size={22} color={Theme.colors.textPrimary} />}
            </Pressable>
          </View>
        </PremiumCard>

        <PremiumButton style={styles.saveButton} onPress={guardar} disabled={saving} accessibilityLabel="Guardar crónica">
          {saving ? <ActivityIndicator color={Theme.colors.textPrimary} /> : <Text style={styles.saveText}>GUARDAR CRÓNICA</Text>}
        </PremiumButton>
        <Pressable
          style={styles.cancelButton}
          onPress={cancelarEdicion}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel="Cancelar edición"
          accessibilityState={{ disabled: saving }}
        >
          <Text style={styles.coverButtonText}>CANCELAR EDICIÓN</Text>
        </Pressable>
        <Pressable
          style={styles.deleteButton}
          onPress={confirmarEliminacion}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel="Eliminar libro"
          accessibilityState={{ disabled: saving }}
        >
          <Ionicons name="trash-outline" size={19} color={Theme.colors.textPrimary} />
          <Text style={styles.deleteText}>ELIMINAR LIBRO</Text>
        </Pressable>
        </> : null}
      </ScrollView>
      {mostrarControlSesion ? (
        <CompactSessionController
          busy={readingSession.busy}
          elapsedLabel={readingSession.elapsedLabel}
          isPaused={readingSession.isPaused}
          onPause={pausarSesionDesdeControl}
          onResume={reanudarSesionDesdeControl}
          onStop={detenerSesionDesdeControl}
          safeBottom={safeAreaInsets.bottom}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Theme.colors.background },
  scroll: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Theme.colors.background },
  topBar: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.md, paddingHorizontal: Theme.spacing.lg, paddingTop: Theme.spacing.sm, paddingBottom: Theme.spacing.sm, backgroundColor: Theme.colors.background, borderBottomWidth: 1, borderBottomColor: Theme.colors.stroke },
  topBarButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Theme.radii.pill, backgroundColor: Theme.colors.surface },
  topBarAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Theme.radii.pill, backgroundColor: Theme.colors.surfaceElevated, borderWidth: 1, borderColor: Theme.colors.strokeStrong },
  topBarButtonPressed: { backgroundColor: Theme.colors.surfacePressed, borderColor: Theme.colors.accentStroke },
  topBarCopy: { flex: 1, minWidth: 0 },
  screenEyebrow: { color: Theme.colors.textTertiary, fontFamily: Theme.typography.families.interfaceMedium, ...Theme.typography.label, textTransform: 'uppercase' },
  screenTitle: { marginTop: 2, color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.cardTitle },
  content: { alignItems: 'stretch', padding: Theme.spacing.lg, paddingBottom: 112 },
  contentWithBottomAction: { paddingBottom: 188 },
  editContent: { paddingBottom: 164 },
  cover: { width: 128, height: 192, borderRadius: Theme.radii.lg, backgroundColor: Theme.colors.surface, ...Theme.shadows.modal },
  placeholder: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.colors.stroke },
  heroCard: { width: '100%', padding: Theme.spacing.lg, marginBottom: Theme.spacing.lg },
  heroLayout: { flexDirection: 'row', alignItems: 'flex-start', gap: Theme.spacing.lg },
  heroCopy: { flex: 1, minWidth: 0 },
  heroRating: { marginTop: Theme.spacing.lg, alignItems: 'flex-start' },
  smallSectionTitle: { color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interfaceMedium, ...Theme.typography.label, marginBottom: Theme.spacing.sm, textTransform: 'uppercase' },
  coverActions: { width: '100%', flexDirection: 'row', gap: Theme.spacing.sm, marginBottom: Theme.spacing.lg },
  coverButton: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Theme.spacing.sm, paddingHorizontal: Theme.spacing.md, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.strokeStrong, borderRadius: Theme.radii.md },
  coverButtonText: { color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interfaceMedium, ...Theme.typography.label },
  card: { width: '100%', padding: Theme.spacing.lg, marginBottom: Theme.spacing.lg },
  ratingCard: { width: '100%', padding: Theme.spacing.lg, marginBottom: Theme.spacing.lg, alignItems: 'center' },
  sectionTitle: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.editorialBold, ...Theme.typography.section, marginBottom: Theme.spacing.md },
  label: { color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interfaceMedium, ...Theme.typography.label, marginTop: Theme.spacing.md, marginBottom: Theme.spacing.sm },
  input: { minHeight: 48, paddingHorizontal: Theme.spacing.md, color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interface, ...Theme.typography.body, backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.strokeStrong, borderRadius: Theme.radii.md },
  notes: { minHeight: 130, paddingTop: Theme.spacing.md },
  ratingBlock: { width: '100%', alignItems: 'center' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: Theme.spacing.xs },
  ratingStarStatic: { width: 34, minHeight: 34, alignItems: 'center', justifyContent: 'center' },
  ratingStarButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.colors.transparent, borderRadius: Theme.radii.pill },
  ratingStarPressed: { backgroundColor: Theme.colors.surfacePressed, borderColor: Theme.colors.accentStroke },
  ratingHelper: { marginTop: Theme.spacing.sm, color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interface, ...Theme.typography.secondary, textAlign: 'center' },
  clearRatingButton: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: Theme.spacing.sm, paddingHorizontal: Theme.spacing.md, borderRadius: Theme.radii.pill },
  clearRatingText: { color: Theme.colors.textTertiary, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.label },
  tagHelp: { marginBottom: Theme.spacing.md, color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interface, ...Theme.typography.secondary },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Theme.spacing.sm },
  tagChip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.xs, paddingHorizontal: Theme.spacing.md, borderWidth: 1, borderColor: Theme.colors.stroke, borderRadius: Theme.radii.pill, backgroundColor: Theme.colors.surface },
  tagChipActive: { borderColor: Theme.colors.accentStroke, backgroundColor: Theme.colors.accentGlow },
  tagText: { color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interfaceMedium, ...Theme.typography.secondary },
  tagTextActive: { color: Theme.colors.textPrimary },
  newTagRow: { flexDirection: 'row', gap: Theme.spacing.sm, marginTop: Theme.spacing.lg },
  newTagInput: { flex: 1 },
  addTagButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: Theme.colors.accentInteractive, borderRadius: Theme.radii.md },
  addTagButtonPressed: { backgroundColor: Theme.colors.accentPressed },
  states: { flexDirection: 'row', flexWrap: 'wrap', gap: Theme.spacing.sm, marginBottom: Theme.spacing.xs },
  stateButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: Theme.spacing.md, borderWidth: 1, borderColor: Theme.colors.stroke, borderRadius: Theme.radii.pill, backgroundColor: Theme.colors.surface },
  stateButtonActive: { borderColor: Theme.colors.accentStroke, backgroundColor: Theme.colors.surfacePressed },
  stateText: { color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interface, ...Theme.typography.secondary, textTransform: 'capitalize' },
  stateTextActive: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interfaceSemiBold },
  saveButton: { width: '100%', marginTop: Theme.spacing.xs },
  saveText: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.button },
  cancelButton: { width: '100%', minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: Theme.spacing.md, borderWidth: 1, borderColor: Theme.colors.strokeStrong, borderRadius: Theme.radii.md },
  deleteButton: { width: '100%', minHeight: 50, flexDirection: 'row', gap: Theme.spacing.sm, alignItems: 'center', justifyContent: 'center', marginTop: Theme.spacing.xl, backgroundColor: Theme.colors.accentPressed, borderWidth: 1, borderColor: Theme.colors.accentStroke, borderRadius: Theme.radii.md },
  deleteText: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.button },
  disabled: { opacity: 0.55 },
  statusBadge: { alignSelf: 'flex-start', minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.sm, paddingHorizontal: Theme.spacing.md, marginBottom: Theme.spacing.md, backgroundColor: Theme.colors.surfacePressed, borderWidth: 1, borderColor: Theme.colors.strokeFocus, borderRadius: Theme.radii.pill },
  statusDot: { width: 7, height: 7, backgroundColor: Theme.colors.accentInteractive, borderRadius: Theme.radii.pill },
  statusText: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.label, textTransform: 'uppercase' },
  museumTitle: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.title },
  museumAuthor: { marginTop: Theme.spacing.sm, color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interface, ...Theme.typography.body },
  progressSummary: { width: '100%', marginTop: Theme.spacing.sm },
  progressSummaryCompact: { marginTop: Theme.spacing.lg },
  progressHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Theme.spacing.md },
  progressLabel: { color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interfaceMedium, ...Theme.typography.label, textTransform: 'uppercase' },
  progressPercent: { color: Theme.colors.accentBright, fontFamily: Theme.typography.families.interfaceSemiBold, fontSize: 20, lineHeight: 25 },
  progressTrack: { height: 9, overflow: 'hidden', marginTop: Theme.spacing.sm, borderRadius: Theme.radii.pill, backgroundColor: Theme.colors.surfacePressed, borderWidth: 1, borderColor: Theme.colors.stroke },
  progressFill: { height: '100%', minWidth: 2, borderRadius: Theme.radii.pill, backgroundColor: Theme.colors.accentInteractive },
  progressMetaRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: Theme.spacing.sm, marginTop: Theme.spacing.sm },
  progressMeta: { color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interface, ...Theme.typography.secondary },
  readingCenterSection: { width: '100%', marginBottom: Theme.spacing.lg },
  sectionHelp: { marginTop: -Theme.spacing.sm, marginBottom: Theme.spacing.md, color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interface, ...Theme.typography.secondary },
  infoRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Theme.spacing.md, borderTopWidth: 1, borderTopColor: Theme.colors.stroke },
  infoLabel: { color: Theme.colors.textTertiary, fontFamily: Theme.typography.families.interfaceMedium, ...Theme.typography.label, textTransform: 'uppercase' },
  infoValue: { flex: 1, color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interface, ...Theme.typography.body, textAlign: 'right' },
  readCard: { width: '100%', marginBottom: Theme.spacing.lg },
  sessionCard: { backgroundColor: Theme.colors.surfaceElevated },
  sessionHeading: { flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.md },
  sessionIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: Theme.colors.surface, borderRadius: Theme.radii.pill },
  sessionIconActive: { backgroundColor: Theme.colors.accentGlow, borderWidth: 1, borderColor: Theme.colors.accentStroke },
  sessionCopy: { flex: 1 },
  sessionTitle: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.cardTitle },
  sessionHelp: { marginTop: Theme.spacing.xs, color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interface, ...Theme.typography.secondary },
  sessionPageRow: { flexDirection: 'row', alignItems: 'center', marginTop: Theme.spacing.lg },
  sessionPageInput: { width: 88, minHeight: 44, marginLeft: 'auto', paddingHorizontal: Theme.spacing.md, color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interfaceMedium, ...Theme.typography.body, textAlign: 'center', backgroundColor: Theme.colors.surface, borderWidth: 1, borderColor: Theme.colors.strokeFocus, borderRadius: Theme.radii.md },
  sessionButton: { width: '100%', marginTop: Theme.spacing.lg },
  readRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.lg },
  readLabel: { width: 90, color: Theme.colors.textTertiary, fontFamily: Theme.typography.families.interfaceMedium, ...Theme.typography.label, textTransform: 'uppercase' },
  readValue: { flex: 1, color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interface, ...Theme.typography.body, textAlign: 'right' },
  readDivider: { height: 1, backgroundColor: Theme.colors.stroke },
  notesText: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interface, ...Theme.typography.body },
  emptyNotes: { color: Theme.colors.textTertiary, fontStyle: 'italic' },
  readingActionPanel: { marginTop: Theme.spacing.lg, paddingTop: Theme.spacing.lg, borderTopWidth: 1, borderTopColor: Theme.colors.stroke },
  readingActionCopy: { marginBottom: Theme.spacing.md },
  readingActionTitle: { color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.cardTitle },
  readingActionHelp: { marginTop: Theme.spacing.xs, color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interface, ...Theme.typography.secondary },
  readingActionButtons: { gap: Theme.spacing.sm },
  inlinePrimaryAction: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Theme.spacing.sm, paddingHorizontal: Theme.spacing.md, borderRadius: Theme.radii.md, backgroundColor: Theme.colors.accentInteractive },
  inlinePrimaryActionPressed: { backgroundColor: Theme.colors.accentPressed, transform: [{ scale: Theme.motion.pressScale }] },
  inlinePrimaryText: { color: Theme.colors.background, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.button },
  inlineSecondaryAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Theme.spacing.sm, paddingHorizontal: Theme.spacing.md, borderWidth: 1, borderColor: Theme.colors.strokeStrong, borderRadius: Theme.radii.md, backgroundColor: Theme.colors.surface },
  inlineSecondaryActionPressed: { backgroundColor: Theme.colors.surfacePressed, borderColor: Theme.colors.accentStroke },
  inlineSecondaryText: { color: Theme.colors.accentBright, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.button },
  sessionDock: { position: 'absolute', left: Theme.spacing.md, right: Theme.spacing.md, bottom: Theme.spacing.sm, flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.md, paddingHorizontal: Theme.spacing.md, paddingTop: Theme.spacing.md, backgroundColor: Theme.colors.overlay, borderWidth: 1, borderColor: Theme.colors.strokeStrong, borderRadius: Theme.radii.xl, ...Theme.shadows.card },
  sessionDockCopy: { flex: 1, minWidth: 0 },
  sessionDockStatus: { color: Theme.colors.textSecondary, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.label, textTransform: 'uppercase' },
  sessionDockTime: { marginTop: 2, color: Theme.colors.textPrimary, fontFamily: Theme.typography.families.interfaceSemiBold, fontSize: 18, lineHeight: 23 },
  sessionDockActions: { flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.sm, flexShrink: 0 },
  sessionDockPrimary: { minHeight: 44, minWidth: 96, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Theme.spacing.md, borderRadius: Theme.radii.md, backgroundColor: Theme.colors.accentInteractive },
  sessionDockPrimaryPressed: { backgroundColor: Theme.colors.accentPressed, transform: [{ scale: Theme.motion.pressScale }] },
  sessionDockPrimaryText: { color: Theme.colors.background, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.button },
  sessionDockSecondary: { minHeight: 44, minWidth: 88, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Theme.spacing.md, borderWidth: 1, borderColor: Theme.colors.strokeStrong, borderRadius: Theme.radii.md, backgroundColor: Theme.colors.surfaceElevated },
  sessionDockSecondaryPressed: { backgroundColor: Theme.colors.surfacePressed, borderColor: Theme.colors.accentStroke },
  sessionDockSecondaryText: { color: Theme.colors.accentBright, fontFamily: Theme.typography.families.interfaceSemiBold, ...Theme.typography.button },
});
