package com.skyecqu.linkextractor.data

import android.content.Context
import android.os.Handler
import android.os.Looper
import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

/** Media3 音频转换；提取音轨和按时间切片段共用同一实现 */
@OptIn(UnstableApi::class)
object AudioTranscoder {
    fun extract(context: Context, source: File, output: File) {
        transform(context, source, output, null)
    }

    fun clip(context: Context, source: File, output: File, startMs: Long, endMs: Long) {
        require(endMs > startMs) { "片段终点必须大于起点" }
        transform(context, source, output, startMs to endMs)
    }

    private fun transform(context: Context, source: File, output: File, range: Pair<Long, Long>?) {
        output.delete()
        val latch = CountDownLatch(1)
        val transformerRef = AtomicReference<Transformer>()
        var failure: Throwable? = null
        val mainHandler = Handler(Looper.getMainLooper())
        mainHandler.post {
            try {
                val item = MediaItem.Builder().setUri(source.toURI().toString()).apply {
                    range?.let { (startMs, endMs) ->
                        setClippingConfiguration(
                            MediaItem.ClippingConfiguration.Builder()
                                .setStartPositionMs(startMs)
                                .setEndPositionMs(endMs)
                                .build()
                        )
                    }
                }.build()
                val edited = EditedMediaItem.Builder(item).setRemoveVideo(true).build()
                val transformer = Transformer.Builder(context)
                    .setAudioMimeType(MimeTypes.AUDIO_AAC)
                    .addListener(object : Transformer.Listener {
                        override fun onCompleted(composition: Composition, result: ExportResult) {
                            latch.countDown()
                        }

                        override fun onError(composition: Composition, result: ExportResult, exception: ExportException) {
                            failure = exception
                            latch.countDown()
                        }
                    })
                    .build()
                transformerRef.set(transformer)
                transformer.start(edited, output.absolutePath)
            } catch (error: Exception) {
                failure = error
                latch.countDown()
            }
        }
        if (!latch.await(15, TimeUnit.MINUTES)) {
            mainHandler.post { transformerRef.get()?.cancel() }
            throw IllegalStateException("音频转换超时，请稍后重试")
        }
        failure?.let { throw it }
        if (!output.exists() || output.length() <= 0L) {
            throw IllegalStateException("音频转换失败，请稍后重试")
        }
    }
}
