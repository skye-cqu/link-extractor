package com.skyecqu.linkextractor.data

import android.content.Context
import android.net.Uri
import com.skyecqu.linkextractor.resolver.LinkResolver
import com.skyecqu.linkextractor.resolver.ResolvedWork
import java.io.File
import java.util.UUID

/** 从已解析的视频中提取音轨；临时文件只在成功发布后删除 */
class AudioExtractionProcessor(
    private val context: Context,
    private val repository: TaskRepository,
    private val resolver: (String) -> ResolvedWork = LinkResolver()::resolve,
    private val download: (String, Map<String, String>, File, (Int) -> Unit) -> MediaDownloadResult =
        { url, headers, file, progress -> MediaDownloader().download(url, headers, file, progress) },
    private val transform: (File, File) -> Unit = { source, output -> AudioTranscoder.extract(context, source, output) },
    private val export: (File, String, String, String, Int) -> Uri =
        { file, kind, title, mime, index -> MediaStoreExporter(context).export(file, kind, title, mime, index) },
) {
    fun extract(taskId: String, assetId: String): SavedMedia = SerialTaskGate.withLock {
        val record = repository.getTask(taskId) ?: throw IllegalArgumentException("任务不存在")
        val work = resolver(record.input)
        val asset = work.assets.firstOrNull { it.id == assetId && it.kind == "video" }
            ?: throw IllegalArgumentException("选中的视频不存在或不是视频资源")
        val source = File.createTempFile("audio-source-", ".mp4", context.cacheDir)
        val output = File(context.cacheDir, "audio-${UUID.randomUUID()}.m4a")
        try {
            val downloaded = download(asset.url, asset.headers, source) {}
            check(downloaded.file == source) { "下载目标不一致" }
            output.delete()
            transform(source, output)
            if (!output.exists() || output.length() <= 0L) {
                throw IllegalStateException("音频转换失败，请稍后重试")
            }
            val uri = export(output, "audio", asset.title, "audio/mp4", 0)
            return SavedMedia(
                id = asset.id,
                kind = "audio",
                title = asset.title,
                uri = uri.toString(),
                mime = "audio/mp4",
                size = output.length(),
            )
        } finally {
            source.delete()
            output.delete()
        }
    }
}
