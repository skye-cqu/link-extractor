package com.skyecqu.linkextractor.data

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.provider.MediaStore
import java.io.ByteArrayOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import org.json.JSONObject

data class ExportedDocument(
    val uri: String,
    val fileName: String,
    val mime: String,
    val size: Long,
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("uri", uri)
        put("fileName", fileName)
        put("mime", mime)
        put("size", size)
    }
}

/** 生成本地 TXT、SRT 和 DOCX，并发布到 Download/链接提取/ */
class DocumentExportProcessor(
    private val context: Context,
    private val repository: TaskRepository,
    private val export: (ByteArray, String, String) -> Uri = { bytes, fileName, mime ->
        DocumentExporter(context).export(bytes, fileName, mime)
    },
) {
    fun export(taskId: String, format: String): ExportedDocument {
        val result = repository.getTaskResult(taskId) ?: throw IllegalArgumentException("任务尚未完成或不存在")
        val extension = when (format) {
            "txt" -> "txt"
            "srt" -> "srt"
            "docx" -> "docx"
            else -> throw IllegalArgumentException("不支持的导出格式")
        }
        val mime = when (extension) {
            "txt" -> "text/plain"
            "srt" -> "application/x-subrip"
            else -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        }
        val bytes = when (extension) {
            "txt" -> txt(result.paragraphs)
            "srt" -> srt(result.paragraphs)
            else -> docx(result.paragraphs)
        }
        val fileName = "${safeTitle(result.task.title)}.$extension"
        val uri = export(bytes, fileName, mime)
        return ExportedDocument(uri.toString(), fileName, mime, bytes.size.toLong())
    }

    private fun txt(paragraphs: List<NativeParagraph>): ByteArray =
        paragraphs.joinToString("\n") { it.text }.toByteArray(Charsets.UTF_8)

    private fun srt(paragraphs: List<NativeParagraph>): ByteArray = buildString {
        paragraphs.forEachIndexed { index, paragraph ->
            if (index > 0) append('\n')
            append(index + 1).append('\n')
            append(formatSrtTime(paragraph.startMs ?: 0L)).append(" --> ")
            append(formatSrtTime(paragraph.endMs ?: (paragraph.startMs ?: 0L))).append('\n')
            append(paragraph.text).append('\n')
        }
    }.toByteArray(Charsets.UTF_8)

    private fun docx(paragraphs: List<NativeParagraph>): ByteArray {
        val body = paragraphs.joinToString("") { paragraph ->
            "<w:p><w:r><w:t xml:space=\"preserve\">${xml(paragraph.text)}</w:t></w:r></w:p>"
        }
        val document = """
            <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
            <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
              <w:body>$body<w:sectPr/></w:body>
            </w:document>
        """.trimIndent()
        val output = ByteArrayOutputStream()
        ZipOutputStream(output).use { zip ->
            zip.putNextEntry(ZipEntry("[Content_Types].xml"))
            zip.write(
                """
                    <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                    <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
                      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
                      <Default Extension="xml" ContentType="application/xml"/>
                      <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
                    </Types>
                """.trimIndent().toByteArray(Charsets.UTF_8)
            )
            zip.closeEntry()
            zip.putNextEntry(ZipEntry("_rels/.rels"))
            zip.write(
                """
                    <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                    <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
                    </Relationships>
                """.trimIndent().toByteArray(Charsets.UTF_8)
            )
            zip.closeEntry()
            zip.putNextEntry(ZipEntry("word/document.xml"))
            zip.write(document.toByteArray(Charsets.UTF_8))
            zip.closeEntry()
        }
        return output.toByteArray()
    }

    private fun formatSrtTime(value: Long): String {
        val safe = value.coerceAtLeast(0)
        val hours = safe / 3_600_000
        val minutes = (safe % 3_600_000) / 60_000
        val seconds = (safe % 60_000) / 1_000
        val millis = safe % 1_000
        return "%02d:%02d:%02d,%03d".format(hours, minutes, seconds, millis)
    }

    private fun xml(value: String): String = value
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")
        .replace("'", "&apos;")

    private fun safeTitle(value: String): String = value
        .replace(Regex("""[\\/:*?"<>|\p{Cntrl}\s]"""), "_")
        .replace(Regex("_+"), "_")
        .trim()
        .trimEnd('.', '_')
        .take(60)
        .ifBlank { "链接提取" }
}

class DocumentExporter(private val context: Context) {
    fun export(bytes: ByteArray, fileName: String, mime: String): Uri {
        val collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        val values = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
            put(MediaStore.MediaColumns.MIME_TYPE, mime)
            put(MediaStore.MediaColumns.RELATIVE_PATH, "Download/链接提取/")
            put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val resolver = context.contentResolver
        val uri = resolver.insert(collection, values) ?: error("无法创建导出文件")
        try {
            resolver.openOutputStream(uri, "w")?.use { it.write(bytes) } ?: error("无法写入导出文件")
            values.clear()
            values.put(MediaStore.MediaColumns.IS_PENDING, 0)
            resolver.update(uri, values, null, null)
            return uri
        } catch (error: Exception) {
            resolver.delete(uri, null, null)
            throw error
        }
    }
}
