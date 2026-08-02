import { recognizeTextFromImage as recognizeTextFromNativeModule } from '../../modules/expo-isbn-ocr';

export async function recognizeTextFromImage(uri) {
  return recognizeTextFromNativeModule(uri);
}
