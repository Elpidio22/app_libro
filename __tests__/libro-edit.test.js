jest.mock('expo-router', () => {
  const React = require('react');
  const router = { back: jest.fn(), replace: jest.fn(), push: jest.fn() };
  return {
    useLocalSearchParams: () => ({ id: '1' }),
    useRouter: () => router,
    useFocusEffect: (callback) => React.useEffect(() => callback(), [callback]),
    __router: router,
  };
});

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///virtual/cache/seleccion-ui.jpg' }],
  })),
}));

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  return { Ionicons: (props) => React.createElement('Ionicons', props) };
});

const mockScrollTo = jest.fn();
jest.mock('../src/hooks/useKeyboardAwareScroll', () => ({
  useKeyboardAwareScroll: () => ({
    scrollRef: { current: { scrollTo: mockScrollTo } },
    keyboardHeight: 0,
    onInputFocus: jest.fn(),
    onScroll: jest.fn(),
  }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({
    top: 0, right: 0, bottom: 12, left: 0,
  }),
}));

const fs = require('fs');
const path = require('path');
const { act, fireEvent, render, waitFor } = require('@testing-library/react-native');
const { Alert, Image } = require('react-native');
const SQLite = require('expo-sqlite');
const FileSystem = require('expo-file-system');
const database = require('../src/database');
const LibroDetalleScreen = require('../src/app/libro/[id]').default;
const { __router: router } = require('expo-router');

describe('edición de la ficha del libro', () => {
  let consoleError;

  beforeAll(() => {
    SQLite.__reset();
  });

  beforeEach(async () => {
    FileSystem.__reset();
    Image.getSize = jest.fn((uri, success) => success(700, 1050));
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    router.back.mockClear();
    router.replace.mockClear();
    router.push.mockClear();
    mockScrollTo.mockClear();
    await database.inicializarBaseDeDatos();
    const db = await database.getDatabase();
    await db.execAsync(`
      DELETE FROM sesiones_lectura;
      DELETE FROM libro_etiquetas;
      DELETE FROM etiquetas;
      DELETE FROM lista_compras;
      DELETE FROM mis_libros;
      DELETE FROM sqlite_sequence;
    `);
    await database.insertarLibro({
      uuid: 'book-0001-test-uuid',
      titulo: 'Libro editable',
      autor: 'Autora',
      paginas_totales: 120,
      pagina_actual: 10,
      estado: 'leyendo',
    });
    const source = new FileSystem.File(FileSystem.Paths.cache, 'seleccion-ui.jpg');
    source.create();
    source.write('imagen-ui');
  });

  afterEach(() => {
    Alert.alert.mockRestore();
    consoleError.mockRestore();
  });

  async function renderFicha(expectedTitle = 'Libro editable') {
    const view = await render(<LibroDetalleScreen />);
    await waitFor(() => expect(view.getAllByText(expectedTitle).length).toBeGreaterThan(0));
    return view;
  }

  async function abrirEdicion(view) {
    await act(async () => {
      fireEvent.press(view.getByLabelText('Editar libro'));
      await Promise.resolve();
    });
    await waitFor(() => expect(view.getByText('GUARDAR CRÓNICA')).toBeTruthy());
  }

  async function presionarPorEtiqueta(view, etiqueta) {
    await act(async () => {
      fireEvent.press(view.getByLabelText(etiqueta));
      await Promise.resolve();
    });
  }

  async function presionarTexto(view, texto) {
    await act(async () => {
      fireEvent.press(view.getByText(texto));
      await Promise.resolve();
    });
  }

  test('muestra botón volver visible y accesible', async () => {
    const view = await renderFicha();
    const volver = view.getByLabelText('Volver a Biblioteca');

    expect(volver.props.accessibilityRole).toBe('button');
    await presionarPorEtiqueta(view, 'Volver a Biblioteca');
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  test('el título largo admite más de una línea en el hero', async () => {
    const tituloLargo = 'Una biblioteca imposible para un lector que todavía conversa con sus fantasmas';
    await database.actualizarLibro(1, { titulo: tituloLargo });

    const view = await renderFicha(tituloLargo);
    const titulos = view.getAllByText(tituloLargo);

    expect(titulos.some((node) => node.props.numberOfLines !== 1)).toBe(true);
  });

  test('portada, autor, estado y progreso aparecen en modo lectura', async () => {
    const view = await renderFicha();

    expect(view.getByLabelText('Portada del libro')).toBeTruthy();
    expect(view.getByText('Autora')).toBeTruthy();
    expect(view.getByLabelText('Estado: leyendo')).toBeTruthy();
    expect(view.getAllByText('10 / 120 páginas').length).toBeGreaterThan(0);
    expect(view.getAllByText('8%').length).toBeGreaterThan(0);
    expect(view.getAllByLabelText('Progreso de lectura: 8%').length).toBeGreaterThan(0);
  });

  test('la acción principal aparece solo en modo lectura', async () => {
    const view = await renderFicha();

    expect(view.queryByLabelText(/Ir al centro de lectura:/)).toBeNull();
    expect(view.queryByTestId('book-session-compact-controller')).toBeNull();
    expect(view.getByText('Iniciar sesión de lectura')).toBeTruthy();
    expect(view.getByText('Ver centro de lectura')).toBeTruthy();
    await abrirEdicion(view);
    expect(view.queryByText('Iniciar sesión de lectura')).toBeNull();
    expect(view.queryByText('Ver centro de lectura')).toBeNull();
  });

  test('centro de lectura, notas, etiquetas e información siguen disponibles', async () => {
    const view = await renderFicha();

    expect(view.getByText('Centro de lectura')).toBeTruthy();
    expect(view.getAllByText('Notas').length).toBeGreaterThan(0);
    expect(view.getByText('Etiquetas')).toBeTruthy();
    expect(view.getByText(/Informaci.n del libro/)).toBeTruthy();
  });

  test('no duplica la acción real de iniciar sesión', async () => {
    const view = await renderFicha();
    const botonCentro = view.getByLabelText('Ver centro de lectura');

    await presionarPorEtiqueta(view, 'Ver centro de lectura');

    expect(botonCentro.props.accessibilityRole).toBe('button');
    expect(botonCentro.props.accessibilityHint).toMatch(/Desplaza/);
    expect(await database.obtenerSesionActiva()).toBeNull();
  });

  test('muestra Sin valorar cuando no existe calificación', async () => {
    const view = await renderFicha();

    expect(view.getAllByText(/Valoraci/).length).toBeGreaterThan(0);
    expect(view.getAllByText('Sin valorar').length).toBeGreaterThan(0);
  });

  test('muestra la calificación existente al abrir la ficha', async () => {
    await database.actualizarLibro(1, { calificacion: 4 });

    const view = await renderFicha();

    expect(view.getAllByText('4 de 5 estrellas').length).toBeGreaterThan(0);
  });

  test('entrar en edición conserva el valor actual y expone estrellas accesibles', async () => {
    await database.actualizarLibro(1, { calificacion: 3 });
    const view = await renderFicha();

    await abrirEdicion(view);

    expect(view.getByText('3 de 5 estrellas')).toBeTruthy();
    expect(view.getByLabelText('Valorar con 3 de 5 estrellas').props.accessibilityState).toMatchObject({
      selected: true,
    });
    [1, 2, 3, 4, 5].forEach((valor) => {
      expect(view.getByLabelText(`Valorar con ${valor} de 5 estrellas`)).toBeTruthy();
    });
  });

  test('seleccionar una estrella cambia solo el estado local hasta guardar', async () => {
    const view = await renderFicha();

    await abrirEdicion(view);
    await presionarPorEtiqueta(view, 'Valorar con 4 de 5 estrellas');

    await waitFor(() => expect(view.getByText('4 de 5 estrellas')).toBeTruthy());
    expect((await database.obtenerLibroPorId(1)).calificacion).toBeNull();
  });

  test('guardar persiste calificación sin alterar otros campos', async () => {
    const antes = await database.obtenerLibroPorId(1);
    const view = await renderFicha();

    await abrirEdicion(view);
    await presionarPorEtiqueta(view, 'Valorar con 5 de 5 estrellas');
    await presionarTexto(view, 'GUARDAR CRÓNICA');

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith(
      'Crónica guardada',
      'Los cambios fueron guardados en el dispositivo.'
    ));
    const despues = await database.obtenerLibroPorId(1);
    expect(despues).toMatchObject({
      titulo: antes.titulo,
      autor: antes.autor,
      paginas_totales: antes.paginas_totales,
      pagina_actual: antes.pagina_actual,
      estado: antes.estado,
      notas: antes.notas,
      calificacion: 5,
    });
  });

  test('cancelar descarta el cambio local de calificación', async () => {
    const view = await renderFicha();

    await abrirEdicion(view);
    await presionarPorEtiqueta(view, 'Valorar con 2 de 5 estrellas');
    await waitFor(() => expect(view.getByText('2 de 5 estrellas')).toBeTruthy());
    await presionarTexto(view, 'CANCELAR EDICIÓN');

    await waitFor(() => expect(view.getAllByText('Sin valorar').length).toBeGreaterThan(0));
    expect((await database.obtenerLibroPorId(1)).calificacion).toBeNull();
  });

  test('puede cambiarse de una valoración a otra antes de guardar', async () => {
    await database.actualizarLibro(1, { calificacion: 2 });
    const view = await renderFicha();

    await abrirEdicion(view);
    await presionarPorEtiqueta(view, 'Valorar con 5 de 5 estrellas');

    await waitFor(() => expect(view.getByText('5 de 5 estrellas')).toBeTruthy());
    expect(view.getByLabelText('Valorar con 5 de 5 estrellas').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(view.getByLabelText('Valorar con 2 de 5 estrellas').props.accessibilityState).toMatchObject({
      selected: false,
    });
  });

  test('permite quitar la valoración persistiendo null', async () => {
    await database.actualizarLibro(1, { calificacion: 4 });
    const view = await renderFicha();

    await abrirEdicion(view);
    await presionarPorEtiqueta(view, 'Quitar valoración');
    await waitFor(() => expect(view.getByText('Sin valorar')).toBeTruthy());
    await presionarTexto(view, 'GUARDAR CRÓNICA');

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith(
      'Crónica guardada',
      'Los cambios fueron guardados en el dispositivo.'
    ));
    expect((await database.obtenerLibroPorId(1)).calificacion).toBeNull();
  });

  test('revierte físicamente la portada si guardar desde la UI falla', async () => {
    const view = await renderFicha();

    await abrirEdicion(view);
    await presionarTexto(view, 'GALERÍA');
    await waitFor(() => {
      expect(FileSystem.__list().some((uri) => uri.includes('/portadas-temporales/portada_temporal_'))).toBe(true);
    });

    SQLite.__failNextBookUpdate(new Error('fallo SQLite desde la UI'));
    await presionarTexto(view, 'GUARDAR CRÓNICA');

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('No se pudo guardar', 'fallo SQLite desde la UI');
    });
    expect(FileSystem.__list().some((uri) => uri.includes('/portadas-temporales/portada_temporal_'))).toBe(false);
    expect(FileSystem.__list().some((uri) => uri.includes('/portadas/portada_optimizada_'))).toBe(false);
  });

  test('iniciar sesion desde progreso usa el flujo real del Centro de lectura', async () => {
    const view = await renderFicha();

    await presionarTexto(view, 'Iniciar sesión de lectura');

    await waitFor(async () => {
      await expect(database.obtenerSesionActiva()).resolves.toMatchObject({ libro_uuid: 'book-0001-test-uuid' });
    });
    expect(mockScrollTo).not.toHaveBeenCalled();
    expect(view.getByText('Sesión en curso')).toBeTruthy();
    expect(view.getByText('Pausar')).toBeTruthy();
    expect(view.getByText('Detener')).toBeTruthy();
    expect(view.queryByText('Reanudar')).toBeNull();
  });

  test('doble toque en iniciar sesion usa el bloqueo sincrónico del controlador compartido', async () => {
    const view = await renderFicha();

    await act(async () => {
      fireEvent.press(view.getByText('Iniciar sesión de lectura'));
      fireEvent.press(view.getByText('Iniciar sesión de lectura'));
      await Promise.resolve();
    });

    await waitFor(async () => {
      const db = await database.getDatabase();
      await expect(db.getFirstAsync("SELECT COUNT(*) AS total FROM sesiones_lectura WHERE estado = 'activa'")).resolves.toMatchObject({ total: 1 });
    });
  });

  test('con sesion activa el controlador compacto pausa y abre el cierre', async () => {
    await database.iniciarSesionLectura('book-0001-test-uuid', 10);
    const view = await renderFicha();

    await waitFor(() => expect(view.getByText('Sesión en curso')).toBeTruthy());
    const controlador = view.getByTestId('book-session-compact-controller');
    expect(controlador.props.accessibilityLabel).toMatch(/Sesi/);
    expect(view.getAllByLabelText('Pausar sesión de lectura').some((node) => node.props.accessibilityRole === 'button')).toBe(true);
    expect(view.getAllByLabelText('Detener sesión de lectura').some((node) => node.props.accessibilityRole === 'button')).toBe(true);

    await presionarTexto(view, 'Pausar');

    await waitFor(async () => {
      await expect(database.obtenerSesionActiva('book-0001-test-uuid')).resolves.toMatchObject({
        pausada_en: expect.any(String),
      });
    });
    expect(view.getByText('Sesión pausada')).toBeTruthy();
    expect(view.queryByText('Pausar')).toBeNull();
    expect(view.getByText('Reanudar')).toBeTruthy();

    await presionarTexto(view, 'Detener');
    await waitFor(() => expect(view.getByText(/Cerrar sesi/)).toBeTruthy());
  });

  test('con sesion pausada el controlador compacto reanuda sin crear otra sesion', async () => {
    const inicial = await database.iniciarSesionLectura('book-0001-test-uuid', 10);
    await database.pausarSesionLectura('book-0001-test-uuid');
    const view = await renderFicha();

    await waitFor(() => expect(view.getByText('Sesión pausada')).toBeTruthy());
    expect(view.getByText('Reanudar')).toBeTruthy();
    expect(view.getByText('Detener')).toBeTruthy();
    expect(view.queryByText('Pausar')).toBeNull();

    await presionarTexto(view, 'Reanudar');

    await waitFor(async () => {
      await expect(database.obtenerSesionActiva('book-0001-test-uuid')).resolves.toMatchObject({
        id: inicial.id,
        pausada_en: null,
      });
    });
    expect(view.getByText('Sesión en curso')).toBeTruthy();
  });

  test('la compensacion inferior depende de la sesion activa', async () => {
    const sinSesion = await renderFicha();
    const scrollSinSesion = sinSesion.getByTestId('book-detail-scroll');
    expect(scrollSinSesion.props.contentContainerStyle).toEqual(expect.arrayContaining([
      expect.objectContaining({ paddingBottom: 32 }),
    ]));
    sinSesion.unmount();

    await database.iniciarSesionLectura('book-0001-test-uuid', 10);
    const conSesion = await renderFicha();
    await waitFor(() => expect(conSesion.getByTestId('book-session-compact-controller')).toBeTruthy());
    await act(async () => {
      fireEvent(conSesion.getByTestId('book-session-compact-controller'), 'layout', {
        nativeEvent: { layout: { height: 88 } },
      });
      await Promise.resolve();
    });
    const scrollConSesion = conSesion.getByTestId('book-detail-scroll');
    expect(scrollConSesion.props.contentContainerStyle).toEqual(expect.arrayContaining([
      expect.objectContaining({ paddingBottom: 104 }),
    ]));
  });

  test('la arquitectura compartida no conserva ref imperativa ni copia sincronizada de sesión', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const detailSource = fs.readFileSync(path.join(repoRoot, 'src/app/libro/[id].js'), 'utf8');
    const centerSource = fs.readFileSync(path.join(repoRoot, 'src/components/BookReadingCenter.js'), 'utf8');

    expect(detailSource).not.toContain('readingCenterRef');
    expect(detailSource).not.toContain('readingSession');
    expect(detailSource).not.toContain('onSessionStateChange');
    expect(centerSource).not.toContain('useImperativeHandle');
    expect(centerSource).not.toContain('forwardRef');
    expect(centerSource).not.toContain('onSessionStateChange');
    expect(centerSource).toContain('sessionController');
  });
});
