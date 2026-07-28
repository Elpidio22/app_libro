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

    expect(view.getByLabelText('Ir al centro de lectura: CONTINUAR LEYENDO')).toBeTruthy();
    await abrirEdicion(view);
    expect(view.queryByLabelText('Ir al centro de lectura: CONTINUAR LEYENDO')).toBeNull();
  });

  test('centro de lectura, notas, etiquetas e información siguen disponibles', async () => {
    const view = await renderFicha();

    expect(view.getByText('Centro de lectura')).toBeTruthy();
    expect(view.getAllByText('Notas').length).toBeGreaterThan(0);
    expect(view.getByText('Etiquetas')).toBeTruthy();
    expect(view.getByText(/Informaci.n del libro/)).toBeTruthy();
  });

  test('no duplica la acción real de iniciar sesión', async () => {
    await database.actualizarLibro(1, { estado: 'quiero leer' });
    const view = await renderFicha();

    expect(view.getByLabelText('Ir al centro de lectura: EMPEZAR LECTURA')).toBeTruthy();
    expect(view.getAllByText(/INICIAR SESI/).length).toBe(1);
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
});
