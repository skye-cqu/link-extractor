package com.skyecqu.linkextractor.data

import android.content.Context
import android.net.Uri
import androidx.test.core.app.ApplicationProvider
import com.skyecqu.linkextractor.resolver.ResolvedWork
import java.io.ByteArrayInputStream
import java.util.zip.ZipInputStream
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [29])
class DocumentExportProcessorTest {
    private lateinit var context: Context
    private lateinit var repository: TaskRepository

    @Before
    fun setUp() {
        context = ApplicationProvider.getApplicationContext()
        repository = TaskRepository(TaskDatabase.createInMemory(context))
    }

    @After
    fun tearDown() {
        repository.close()
    }

    @Test
    fun `TXT 导出纯文稿`() {
        val id = taskWithTranscript()
        var bytes = byteArrayOf()
        val processor = processor { data, fileName, mime ->
            bytes = data
            assertEquals("测试_文稿_1.txt", fileName)
            assertEquals("text/plain", mime)
            Uri.parse("content://downloads/1")
        }

        val result = processor.export(id, "txt")

        assertEquals("第一句\n第二句", bytes.toString(Charsets.UTF_8))
        assertEquals("content://downloads/1", result.uri)
    }

    @Test
    fun `SRT 导出毫秒级时间戳`() {
        val id = taskWithTranscript()
        var bytes = byteArrayOf()
        val processor = processor { data, _, _ -> bytes = data; Uri.EMPTY }

        processor.export(id, "srt")

        val text = bytes.toString(Charsets.UTF_8)
        assertTrue(text.contains("1\n00:00:00,000 --> 00:00:01,200\n第一句"))
        assertTrue(text.contains("2\n00:00:01,200 --> 00:00:02,500\n第二句"))
    }

    @Test
    fun `DOCX 是包含正文的有效 Office Open XML 压缩包`() {
        val id = taskWithTranscript()
        var bytes = byteArrayOf()
        val processor = processor { data, fileName, mime ->
            bytes = data
            assertEquals("测试_文稿_1.docx", fileName)
            assertEquals(
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                mime,
            )
            Uri.EMPTY
        }

        processor.export(id, "docx")

        val entries = mutableMapOf<String, String>()
        ZipInputStream(ByteArrayInputStream(bytes)).use { zip ->
            while (true) {
                val entry = zip.nextEntry ?: break
                entries[entry.name] = zip.readBytes().toString(Charsets.UTF_8)
            }
        }
        assertTrue(entries.containsKey("[Content_Types].xml"))
        assertTrue(entries.containsKey("_rels/.rels"))
        assertTrue(entries.getValue("word/document.xml").contains("第一句"))
        assertTrue(entries.getValue("word/document.xml").contains("第二句"))
    }

    private fun processor(export: (ByteArray, String, String) -> Uri): DocumentExportProcessor =
        DocumentExportProcessor(context, repository, export = export)

    private fun taskWithTranscript(): String {
        val record = repository.createLinkTask("https://v.douyin.com/abc/")
        val work = ResolvedWork("抖音", "测试: 文稿/1", "", emptyList(), emptyList())
        repository.completeWithWork(record.task.id, work)
        repository.completeTranscription(
            record.task.id,
            listOf(
                NativeParagraph("${record.task.id}-p0", "第一句", 0, 1_200),
                NativeParagraph("${record.task.id}-p1", "第二句", 1_200, 2_500),
            ),
        )
        return record.task.id
    }
}
