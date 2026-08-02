import { requireNativeModule } from 'expo-modules-core';

let ExpoIsbnOcrNative = null;

try {
  ExpoIsbnOcrNative = requireNativeModule('ExpoIsbnOcr');
} catch {
  ExpoIsbnOcrNative = null;
}

export async function recognizeTextFromImage(uri) {
  if (!ExpoIsbnOcrNative?.recognizeTextFromImage) {
    const error = new Error('El módulo OCR nativo no está disponible en esta compilación.');
    error.code = 'OCR_MODULE_UNAVAILABLE';
    throw error;
  }
  return ExpoIsbnOcrNative.recognizeTextFromImage(uri);
}

export default {
  recognizeTextFromImage,
};
