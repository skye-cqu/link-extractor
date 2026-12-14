package com.skyecqu.linkextractor.data

import android.content.Context
import android.net.Uri
import com.skyecqu.linkextractor.resolver.LinkResolver
import com.skyecqu.linkextractor.resolver.ResolvedWork
import java.io.File
import org.json.JSONArray
import org.json.JSONObject

data class SavedMedia(
    val id: String,
    val kind: String,
    val title: String,
    val uri: String,
    val mime: String,
    val size: Long,
)

data class SaveMediaResult(
    val saved: List<SavedMedia>,
    val folder: String,
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("saved", JSONArray().apply { saved.forEach { put(it.toJson()) } })
        put("folder", folder)
    }
}

fun SavedMedia.toJson(): JSONObject = JSONObject().apply {
    put("id", id)
    put("kind", kind)
    put("title", title)
    put("uri", uri)
    put("mime", mime)
    put("size", size)
}

/** 重新解析临时直链，串行下载选中的资源并发布到 MediaStore */
class MediaSaveProcessor(
    private val context: Context,
    private val repository: TaskRepository,
    private val resolver: (String) -> ResolvedWork = LinkResolver()::resolve,
    private val download: (String, Map<String, String>, File, (Int) -> Unit) -> MediaDownloadResult =
        { url, headers, file, progress -> MediaDownloader().download(url, headers, file, progress) },
    private val export: (File, String, String, String, Int) -> Uri =
        { file, kind, title, mime, index -> MediaStoreExporter(context).export(file, kind, title, mime, index) },
) {
    fun save(
        taskId: String,
        assetIds: List<String> = emptyList(),
        imageIndexes: List<Int> = emptyList(),
    ): SaveMediaResult = SerialTaskGate.withLock {
        val record = repository.getTask(taskId) ?: throw IllegalArgumentException("任务不存在")
        val work = resolver(record.input)
        val assets = if (assetIds.isEmpty()) work.assets else assetIds.map { id ->
            work.assets.firstOrNull { it.id == id } ?: throw IllegalArgumentException("选中的视频或音频不存在")
        }
        val images = if (imageIndexes.isEmpty()) work.images else imageIndexes.map { index ->
            work.images.getOrNull(index - 1) ?: throw IllegalArgumentException("选中的图片不存在")
        }
        val total = assets.size + images.size
        if (total == 0) throw IllegalArgumentException("这个作品没有可保存的媒体资源")

        val directory = File(context.cacheDir, "downloads").apply { mkdirs() }
        val saved = mutableListOf<SavedMedia>()
        var completed = 0
        repository.updateProgress(taskId, 5, "download")

        assets.forEachIndexed { index, asset ->
            val file = File(directory, "${taskId}_${safeId(asset.id)}.part")
            val result = download(asset.url, asset.headers, file) { percent ->
                val overall = ((completed * 100L + percent) / total).toInt().coerceIn(0, 100)
                repository.updateProgress(taskId, overall, "download")
            }
            val uri = export(result.file, asset.kind, asset.title.ifBlank { work.title }, asset.mime, index)
            saved += SavedMedia(asset.id, asset.kind, asset.title, uri.toString(), asset.mime, result.file.length())
            result.file.delete()
            completed++
        }

        images.forEachIndexed { index, image ->
            val file = File(directory, "${taskId}_${safeId(image.id)}.part")
            val mime = imageMime(image.url)
            val result = download(image.url, image.headers, file) { percent ->
                val overall = ((completed * 100L + percent) / total).toInt().coerceIn(0, 100)
                repository.updateProgress(taskId, overall, "download")
            }
            val uri = export(result.file, "image", work.title, mime, index + 1)
            saved += SavedMedia(image.id, "image", work.title, uri.toString(), mime, result.file.length())
            result.file.delete()
            completed++
        }

        repository.updateProgress(taskId, 100, null)
        val kind = saved.first().kind
        val folder = when (kind) {
            "video" -> "Movies/链接提取/"
            "audio" -> "Music/链接提取/"
            else -> "Pictures/链接提取/"
        }
        return SaveMediaResult(saved, folder)
    }

    private fun safeId(value: String): String = value.replace(Regex("[^A-Za-z0-9_-]"), "_")

    private fun imageMime(url: String): String = when (url.substringBefore('?').substringAfterLast('/').substringAfterLast('.').lowercase()) {
        "png" -> "image/png"
        "webp" -> "image/webp"
        "gif" -> "image/gif"
        else -> "image/jpeg"
    }
}
