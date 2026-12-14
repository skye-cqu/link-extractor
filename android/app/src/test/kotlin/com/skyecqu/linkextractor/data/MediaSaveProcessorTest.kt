package com.skyecqu.linkextractor.data

import android.content.Context
import android.net.Uri
import androidx.test.core.app.ApplicationProvider
import com.skyecqu.linkextractor.resolver.ResolvedAsset
import com.skyecqu.linkextractor.resolver.ResolvedImage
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
class MediaSaveProcessorTest {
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
    fun `只保存选中的视频资源`() {
        val record = repository.createLinkTask("https://v.douyin.com/abc/")
        val work = ResolvedWork(
            platform = "抖音",
            title = "多视频作品",
            description = "",
            tags = emptyList(),
            assets = listOf(video("a", "第一段"), video("b", "第二段")),
        )
        val downloads = mutableListOf<String>()
        val processor = MediaSaveProcessor(
            context = context,
            repository = repository,
            resolver = { work },
            download = { url, _, destination, _ ->
                downloads += url
                destination.writeText("media")
                MediaDownloadResult(destination, 5, false)
            },
            export = { source, kind, title, mime, _ ->
                assertEquals("media", source.readText())
                Uri.parse("content://media/video/1")
            },
        )

        val result = processor.save(record.task.id, assetIds = listOf("b"))

        assertEquals(1, result.saved.size)
        assertEquals("第二段", result.saved[0].title)
        assertEquals(listOf("https://media.example/b.mp4"), downloads)
        assertEquals("content://media/video/1", result.saved[0].uri)
        assertTrue(result.saved[0].size > 0)
    }

    @Test
    fun `图集按选择顺序保存并推断图片类型`() {
        val record = repository.createLinkTask("https://v.douyin.com/gallery/")
        val work = ResolvedWork(
            platform = "抖音",
            title = "图集",
            description = "",
            tags = emptyList(),
            assets = emptyList(),
            images = listOf(
                ResolvedImage("i1", "https://media.example/1.jpg"),
                ResolvedImage("i2", "https://media.example/2.png"),
            ),
        )
        val mimes = mutableListOf<String>()
        val processor = MediaSaveProcessor(
            context = context,
            repository = repository,
            resolver = { work },
            download = { _, _, destination, _ ->
                destination.writeBytes(byteArrayOf(1, 2, 3))
                MediaDownloadResult(destination, 3, false)
            },
            export = { _, kind, _, mime, _ ->
                mimes += mime
                Uri.parse("content://media/image/${mimes.size}")
            },
        )

        val result = processor.save(record.task.id, imageIndexes = listOf(2, 1))

        assertEquals(listOf("image/png", "image/jpeg"), mimes)
        assertEquals(2, result.saved.size)
    }

    @Test(expected = IllegalArgumentException::class)
    fun `选中的资源不存在时停止保存`() {
        val record = repository.createLinkTask("https://v.douyin.com/abc/")
        val processor = MediaSaveProcessor(
            context = context,
            repository = repository,
            resolver = { ResolvedWork("抖音", "作品", "", emptyList(), emptyList()) },
            download = { _, _, destination, _ -> MediaDownloadResult(destination, 0, false) },
            export = { _, _, _, _, _ -> Uri.EMPTY },
        )

        processor.save(record.task.id, assetIds = listOf("missing"))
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
