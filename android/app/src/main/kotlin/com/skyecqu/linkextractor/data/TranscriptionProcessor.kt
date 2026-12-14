package com.skyecqu.linkextractor.data

import android.content.Context
import android.media.MediaMetadataRetriever
import com.skyecqu.linkextractor.resolver.LinkResolver
import com.skyecqu.linkextractor.resolver.ResolvedAsset
import com.skyecqu.linkextractor.resolver.ResolvedWork
import java.io.File
import java.util.UUID
import org.json.JSONObject

/** 串行完成下载、音轨提取、长音频分段、API 转写与本地落库 */
class TranscriptionProcessor(
    private val context: Context,
    private val repository: TaskRepository,
    private val config: () -> JSONObject? = { ModelConfigStore(context).load() },
    private val resolver: (String) -> ResolvedWork = LinkResolver()::resolve,
    private val download: (String, Map<String, String>, File, (Int) -> Unit) -> MediaDownloadResult =
        { url, headers, file, progress -> MediaDownloader().download(url, headers, file, progress) },
    private val extractAudio: (Context, File, File) -> Unit = AudioTranscoder::extract,
    private val clipAudio: (Context, File, File, Long, Long) -> Unit = AudioTranscoder::clip,
    private val transcribe: (File, JSONObject) -> TranscriptionResult = TranscriptionApi()::transcribe,
    private val durationOf: (File) -> Long = ::mediaDurationMs,
) {
    fun process(taskId: String, assetId: String): Unit = SerialTaskGate.withLock {
        val record = repository.getTask(taskId) ?: throw IllegalArgumentException("任务不存在")
        if (record.task.status != "completed") throw IllegalArgumentException("作品尚未识别完成")
        val work = resolver(record.input)
        val asset = work.assets.firstOrNull { it.id == assetId && it.kind in setOf("video", "audio") }
            ?: throw IllegalArgumentException("选中的视频或音频不存在")
        val modelConfig = config() ?: throw IllegalArgumentException("请先在设置中配置模型 API")
        if (modelConfig.optString("baseUrl").isBlank() || modelConfig.optString("transcribeModel").isBlank()) {
            throw IllegalArgumentException("请先填写模型接口地址和语音转写模型")
        }

        repository.beginTranscription(taskId)
        val directory = File(context.cacheDir, "transcription/$taskId/${UUID.randomUUID()}").apply { mkdirs() }
        try {
            val source = File(directory, "source.${extensionOf(asset)}")
            val downloaded = download(asset.url, asset.headers, source) { percent ->
                repository.updateTranscriptionProgress(taskId, (percent * 0.2).toInt())
            }
            check(downloaded.file == source) { "下载目标不一致" }
            repository.updateTranscriptionProgress(taskId, 25)

            val audio = if (asset.kind == "audio" && source.length() <= MAX_UPLOAD_BYTES) {
                source
            } else {
                File(directory, "audio.m4a").also { output ->
                    extractAudio(context, source, output)
                    repository.updateTranscriptionProgress(taskId, 40)
                }
            }
            val chunks = buildChunks(directory, audio, asset.durationMs ?: durationOf(source))
            val paragraphs = mutableListOf<NativeParagraph>()
            chunks.forEachIndexed { index, chunk ->
                val result = transcribe(chunk.file, modelConfig)
                result.segments.forEach { segment ->
                    val text = segment.text.trim()
                    if (text.isBlank()) return@forEach
                    paragraphs += NativeParagraph(
                        id = "$taskId-t${paragraphs.size}",
                        text = text,
                        startMs = chunk.offsetMs + segment.startMs,
                        endMs = segment.endMs?.let { chunk.offsetMs + it },
                    )
                }
                val completed = ((index + 1) * 100L / chunks.size).toInt()
                repository.updateTranscriptionProgress(taskId, 40 + (completed * 0.6).toInt())
            }
            repository.completeTranscription(taskId, paragraphs)
        } catch (error: Exception) {
            repository.failTranscription(taskId, error.message ?: "转写失败，请稍后重试")
            throw error
        } finally {
            directory.deleteRecursively()
        }
    }

    private fun buildChunks(directory: File, audio: File, durationMs: Long): List<AudioChunk> {
        if (audio.length() <= MAX_UPLOAD_BYTES) return listOf(AudioChunk(audio, 0))
        if (durationMs <= 0) throw IllegalArgumentException("无法读取音频时长，请重新识别后再试")
        val chunks = mutableListOf<AudioChunk>()
        var start = 0L
        while (start < durationMs) {
            val end = minOf(start + CHUNK_MS, durationMs)
            val file = File(directory, "chunk-$start.m4a")
            clipAudio(context, audio, file, start, end)
            if (file.length() > MAX_UPLOAD_BYTES) {
                throw IllegalArgumentException("单段音频仍超过 20 MB，请选择更短的片段")
            }
            chunks += AudioChunk(file, start)
            start = end
        }
        return chunks
    }

    private fun extensionOf(asset: ResolvedAsset): String = when {
        asset.kind == "video" -> "mp4"
        asset.mime == "audio/mpeg" -> "mp3"
        asset.mime == "audio/wav" -> "wav"
        asset.mime == "audio/ogg" -> "ogg"
        else -> "m4a"
    }

    private data class AudioChunk(val file: File, val offsetMs: Long)

    companion object {
        private const val MAX_UPLOAD_BYTES = 20L * 1024 * 1024
        private const val CHUNK_MS = 8 * 60 * 1_000L
    }
}

private fun mediaDurationMs(file: File): Long = runCatching {
    val retriever = MediaMetadataRetriever()
    try {
        retriever.setDataSource(file.absolutePath)
        retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
    } finally {
        retriever.release()
    }
}.getOrDefault(0L)
