const resolveConfig = require('../app.config');
const baseConfig = require('../app.json').expo;
const easConfig = require('../eas.json');

function configFor(variant) {
  const previous = process.env.APP_VARIANT;
  process.env.APP_VARIANT = variant;
  try {
    return resolveConfig({ config: baseConfig });
  } finally {
    if (previous === undefined) delete process.env.APP_VARIANT;
    else process.env.APP_VARIANT = previous;
  }
}

describe('variantes de la aplicación', () => {
  test('producción conserva identidad y package', () => {
    const config = configFor('production');

    expect(config).toMatchObject({
      name: 'Mi Biblioteca',
      scheme: 'applibro',
      android: { package: 'com.elpidioluna.mibiblioteca' },
      extra: { appVariant: 'production' },
    });
    expect(config.android.versionCode).toBeUndefined();
  });

  test('development conserva su identidad independiente', () => {
    const config = configFor('development');

    expect(config).toMatchObject({
      name: 'Mi Biblioteca Dev',
      scheme: 'mibiblioteca-dev',
      android: { package: 'com.elpidioluna.mibiblioteca.dev' },
      extra: { appVariant: 'development' },
    });
    expect(config.android.versionCode).toBeUndefined();
  });

  test('preview tiene package, scheme, nombre exclusivos y versionCode 3', () => {
    const config = configFor('preview');

    expect(config).toMatchObject({
      name: 'Mi Biblioteca Prueba',
      scheme: 'mi-biblioteca-preview',
      android: {
        package: 'com.elpidioluna.mibiblioteca.preview',
        versionCode: 3,
      },
      extra: { appVariant: 'preview' },
    });
  });

  test('scanner test tiene package, scheme y nombre exclusivos', () => {
    const config = configFor('scannertest');

    expect(config).toMatchObject({
      name: 'Mi Biblioteca Scanner Test',
      scheme: 'mi-biblioteca-scannertest',
      android: { package: 'com.elpidioluna.mibiblioteca.scannertest' },
      extra: { appVariant: 'scannertest' },
    });
    expect(config.android.versionCode).toBeUndefined();
  });

  test('las cuatro variantes no colisionan en package ni scheme', () => {
    const variants = ['production', 'development', 'preview', 'scannertest'].map(configFor);
    expect(new Set(variants.map((config) => config.android.package)).size).toBe(4);
    expect(new Set(variants.map((config) => config.scheme)).size).toBe(4);
  });

  test('el perfil EAS preview genera APK interno sin development client', () => {
    expect(easConfig.build.preview).toMatchObject({
      developmentClient: false,
      distribution: 'internal',
      env: { APP_VARIANT: 'preview' },
      android: { buildType: 'apk' },
    });
  });

  test('el perfil EAS scannertest genera development client interno APK', () => {
    expect(easConfig.build.scannertest).toMatchObject({
      developmentClient: true,
      distribution: 'internal',
      env: { APP_VARIANT: 'scannertest' },
      android: { buildType: 'apk' },
    });
  });
});
