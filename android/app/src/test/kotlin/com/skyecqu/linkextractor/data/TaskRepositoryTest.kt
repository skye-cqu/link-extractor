package com.skyecqu.linkextractor.data

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.skyecqu.linkextractor.resolver.ResolvedAsset
import com.skyecqu.linkextractor.resolver.ResolvedImage
import com.skyecqu.linkextractor.resolver.ResolvedWork
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [29])
class TaskRepositoryTest {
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
    fun `识别结果写入历史并可读取`() {
        val created = repository.createLinkTask("7.89 复制打开抖音 https://v.douyin.com/abc/")
        assertEquals("processing", created.task.status)
        assertEquals("resolve", created.task.stage)

        repository.completeWithWork(
            created.task.id,
            ResolvedWork(
                platform = "抖音",
                title = "测试视频",
                description = "测试简介",
                tags = listOf("标签"),
                assets = listOf(
                    ResolvedAsset(
                        id = "asset-1",
                        kind = "video",
                        title = "测试视频",
                        url = "https://media.example/video.mp4",
                        headers = mapOf("Referer" to "https://www.douyin.com/"),
                        mime = "video/mp4",
                        quality = "720p",
                        size = 1234,
                        durationMs = 12_000,
                    )
                ),
                durationMs = 12_000,
            )
        )

        val result = repository.getTaskResult(created.task.id)!!
        assertEquals("completed", result.task.status)
        assertEquals("link_video", result.task.source)
        assertEquals("测试视频", result.task.title)
        assertEquals(12, result.task.durationSec)
        assertEquals(1, result.detail?.assets?.size)
        assertEquals("测试简介", result.detail?.description)
        assertTrue(result.paragraphs.isEmpty())
        assertEquals(1, repository.getStats().platforms["抖音"])
    }

    @Test
    fun `文章正文按段落保存并支持分页历史`() {
        val first = repository.createLinkTask("https://mp.weixin.qq.com/s/first")
        val second = repository.createLinkTask("https://mp.weixin.qq.com/s/second")
        repository.completeWithWork(
            first.task.id,
            ResolvedWork("微信公众号", "文章一", "第一段。\n\n第二段。", emptyList(), emptyList())
        )
        repository.completeWithWork(
            second.task.id,
            ResolvedWork("微信公众号", "文章二", "另一段。", emptyList(), emptyList())
        )

        val result = repository.getTaskResult(first.task.id)!!
        assertEquals(2, result.paragraphs.size)
        assertEquals("第一段。", result.paragraphs[0].text)
        val page = repository.listTasks(status = "completed", page = 1, pageSize = 1)
        assertEquals(2, page.total)
        assertEquals(1, page.list.size)
        assertEquals("文章二", page.list[0].title)
    }

    @Test
    fun `公众号文章带配图仍按正文保存`() {
        val record = repository.createLinkTask("https://mp.weixin.qq.com/s/article")
        repository.completeWithWork(
            record.task.id,
            ResolvedWork(
                platform = "微信公众号",
                title = "文章",
                description = "正文段落",
                tags = emptyList(),
                assets = emptyList(),
                images = listOf(ResolvedImage("wechat-image-0", "https://example.com/a.jpg")),
            )
        )

        val result = repository.getTaskResult(record.task.id)!!
        assertEquals("link_article", result.task.source)
        assertEquals("正文段落", result.paragraphs.single().text)
        assertEquals(1, result.detail?.imageCount)
    }

    @Test
    fun `删除任务同时删除段落且不影响其他记录`() {
        val keep = repository.createLinkTask("https://mp.weixin.qq.com/s/keep")
        val remove = repository.createLinkTask("https://mp.weixin.qq.com/s/remove")
        repository.completeWithWork(keep.task.id, ResolvedWork("微信公众号", "保留", "保留正文", emptyList(), emptyList()))
        repository.completeWithWork(remove.task.id, ResolvedWork("微信公众号", "删除", "删除正文", emptyList(), emptyList()))

        repository.deleteTask(remove.task.id)

        assertNull(repository.getTaskResult(remove.task.id))
        assertEquals("保留", repository.getTaskResult(keep.task.id)!!.task.title)
    }
}
