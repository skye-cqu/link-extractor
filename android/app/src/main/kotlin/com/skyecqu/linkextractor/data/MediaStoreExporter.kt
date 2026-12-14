package com.skyecqu.linkextractor.data

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.provider.MediaStore
import java.io.File

/** 通过 MediaStore 发布媒体；Android 10+ 写入应用自己创建的文件不需要存储权限 */
class MediaStoreExporter(private val context: Context) {
    fun export(
        source: File,
        kind: String,
        title: String,
        mime: String,
        index: Int = 0,
    ): Uri {
        val collection = when (kind) {
            "video" -> MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
            "audio" -> MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
            "image" -> MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
            else -> throw IllegalArgumentException("不支持的媒体类型")
        }
        val relativePath = when (kind) {
            "video" -> "Movies/链接提取/"
            "audio" -> "Music/链接提取/"
            "image" -> "Pictures/链接提取/"
            else -> error("不支持的媒体类型")
        }
        val values = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, fileName(title, mime, index))
            put(MediaStore.MediaColumns.MIME_TYPE, mime)
            put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath)
            put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val resolver = context.contentResolver
        val uri = resolver.insert(collection, values) ?: error("无法创建媒体文件")
        try {
            resolver.openOutputStream(uri, "w")?.use { output ->
                source.inputStream().use { input -> input.copyTo(output) }
            } ?: error("无法写入媒体文件")
            values.clear()
            values.put(MediaStore.MediaColumns.IS_PENDING, 0)
            resolver.update(uri, values, null, null)
            return uri
        } catch (error: Exception) {
            resolver.delete(uri, null, null)
            throw error
        }
    }

    private fun fileName(title: String, mime: String, index: Int): String {
        val cleaned = title.replace(Regex("""[\\/:*?"<>|\p{Cntrl}\s]"""), "_")
            .replace(Regex("_+"), "_")
            .trim()
            .trimEnd('.', '_')
            .take(60)
            .ifBlank { "链接提取" }
        val suffix = if (index > 0) "_$index" else ""
        val extension = when (mime) {
            "video/mp4" -> "mp4"
            "video/webm" -> "webm"
            "audio/mpeg", "audio/mp3" -> "mp3"
            "audio/mp4", "audio/aac" -> "m4a"
            "audio/ogg" -> "ogg"
            "audio/wav", "audio/x-wav" -> "wav"
            "image/jpeg" -> "jpg"
            "image/png" -> "png"
            "image/webp" -> "webp"
            "image/gif" -> "gif"
            else -> "bin"
        }
        return "$cleaned$suffix.$extension"
    }
}
