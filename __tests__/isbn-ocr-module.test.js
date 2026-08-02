const fs = require('fs');
const path = require('path');

describe('expo-isbn-ocr local module', () => {
  const moduleRoot = path.join(__dirname, '..', 'modules', 'expo-isbn-ocr');

  test('declara autolinking Android para Expo Modules API', () => {
    const config = JSON.parse(fs.readFileSync(path.join(moduleRoot, 'expo-module.config.json'), 'utf8'));

    expect(config.platforms).toEqual(['android']);
    expect(config.android.modules).toEqual(['expo.modules.isbnocr.ExpoIsbnOcrModule']);
  });

  test('incluye ML Kit Text Recognition v2 latin embebido en el modulo local', () => {
    const gradle = fs.readFileSync(path.join(moduleRoot, 'android', 'build.gradle'), 'utf8');

    expect(gradle).toContain('expo-module-gradle-plugin');
    expect(gradle).toContain('com.google.mlkit:text-recognition:16.0.1');
    expect(gradle).not.toContain('play-services-mlkit-text-recognition');
  });
});
