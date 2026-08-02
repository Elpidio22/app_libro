package expo.modules.isbnocr

import android.net.Uri
import com.google.android.gms.tasks.Task
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.suspendCancellableCoroutine

class ExpoIsbnOcrModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ExpoIsbnOcr")

    AsyncFunction("recognizeTextFromImage") Coroutine { uri: String ->
      try {
        val context = appContext.reactContext
          ?: throw CodedException("OCR_CONTEXT_UNAVAILABLE", "React context is unavailable.", null)
        val image = InputImage.fromFilePath(context, Uri.parse(uri))
        val result = TextRecognition
          .getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
          .process(image)
          .awaitResult()

        return@Coroutine mapOf(
          "text" to result.text,
          "lines" to result.textBlocks.flatMap { block -> block.lines.map { line -> line.text } },
          "blocks" to result.textBlocks.map { block -> block.toPayload() }
        )
      } catch (error: Throwable) {
        throw when (error) {
          is CodedException -> error
          else -> CodedException("OCR_PROCESSING_FAILED", error.message ?: "OCR processing failed.", error)
        }
      }
    }
  }
}

private fun Text.TextBlock.toPayload(): Map<String, Any> =
  mapOf(
    "text" to text,
    "lines" to lines.map { line -> line.text }
  )

private suspend fun <T> Task<T>.awaitResult(): T =
  suspendCancellableCoroutine { continuation ->
    addOnSuccessListener { result ->
      if (continuation.isActive) continuation.resume(result)
    }
    addOnFailureListener { error ->
      if (continuation.isActive) continuation.resumeWithException(error)
    }
    addOnCanceledListener {
      if (continuation.isActive) continuation.cancel()
    }
  }
