package com.skyecqu.linkextractor.data

import android.content.Context
import android.net.Uri
import androidx.test.core.app.ApplicationProvider
import com.skyecqu.linkextractor.resolver.ResolvedAsset
import com.skyecqu.linkextractor.resolver.ResolvedWork
import java.io.File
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
class AudioExtractionProcessorTest {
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
    fun `提取选中视频的音轨并导出为音频`() {
        val record = repository.createLinkTask("https://v.douyin.com/abc/")
        val work = ResolvedWork(
            platform = "抖音",
            title = "多视频作品",
            description = "",
            tags = emptyList(),
            assets = listOf(video("a", "第一段"), video("b", "第二段")),
        )
        val downloads = mutableListOf<String>()
        val exports = mutableListOf<Triple<String, String, String>>()
        val processor = AudioExtractionProcessor(
            context = context,
            repository = repository,
            resolver = { work },
            download = { url, _, destination, _ ->
                downloads += url
                destination.writeText("media")
                MediaDownloadResult(destination, 5, false)
            },
            transform = { source, output ->
                assertEquals("media", source.readText())
                output.writeBytes(byteArrayOf(1, 2, 3, 4))
            },
            export = { source, kind, title, mime, _ ->
                assertEquals(4, source.length())
                exports += Triple(kind, title, mime)
                Uri.parse("content://media/audio/1")
            },
        )

        val result = processor.extract(record.task.id, assetId = "b")

        assertEquals(listOf("https://media.example/b.mp4"), downloads)
        assertEquals(listOf(Triple("audio", "第二段", "audio/mp4")), exports)
        assertEquals("audio", result.kind)
        assertEquals("audio/mp4", result.mime)
        assertEquals("content://media/audio/1", result.uri)
        assertEquals(4, result.size)
    }

    @Test(expected = IllegalArgumentException::class)
    fun `选中资源不是视频时停止提取`() {
        val record = repository.createLinkTask("https://v.douyin.com/abc/")
        val processor = AudioExtractionProcessor(
            context = context,
            repository = repository,
            resolver = {
                ResolvedWork(
                    platform = "抖音",
                    title = "音频作品",
                    description = "",
                    tags = emptyList(),
                    assets = listOf(video("a", "第一段").copy(kind = "audio")),
                )
            },
            download = { _, _, destination, _ -> MediaDownloadResult(destination, 0, false) },
            transform = { _, output -> output.writeText("audio") },
            export = { _, _, _, _, _ -> Uri.EMPTY },
        )

        processor.extract(record.task.id, assetId = "a")
    }

    @Test
    fun `转换失败后清理临时文件`() {
        val record = repository.createLinkTask("https://v.douyin.com/abc/")
        val work = ResolvedWork("抖音", "作品", "", emptyList(), listOf(video("a", "第一段")))
        val processor = AudioExtractionProcessor(
            context = context,
            repository = repository,
            resolver = { work },
            download = { _, _, destination, _ ->
                destination.writeText("media")
                MediaDownloadResult(destination, 5, false)
            },
            transform = { _, output ->
                output.writeText("partial")
                throw IllegalStateException("转换失败")
            },
            export = { _, _, _, _, _ -> Uri.EMPTY },
        )

        val before = context.cacheDir.listFiles()?.toSet().orEmpty()
        try {
            processor.extract(record.task.id, assetId = "a")
            throw AssertionError("应当转换失败")
        } catch (_: IllegalStateException) {
            // 预期失败
        }
        val after = context.cacheDir.listFiles()?.toSet().orEmpty()
        assertTrue(after == before)
    }

    private fun video(id: String, title: String) = ResolvedAsset(
        id = id,
        kind = "video",
        title = title,
        url = "https://media.example/$id.mp4",
        headers = emptyMap(),
        mime = "video/mp4",
        quality = "720p",
        size = 5,
    )
}
