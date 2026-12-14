package com.skyecqu.linkextractor.data

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.skyecqu.linkextractor.resolver.ResolvedAsset
import com.skyecqu.linkextractor.resolver.ResolvedWork
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [29])
class TranscriptionRepositoryTest {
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
    fun `开始转写不改变已完成任务和历史可见性`() {
        val id = completedTask()

        repository.beginTranscription(id)
        repository.updateTranscriptionProgress(id, 45)

        val task = repository.getTask(id)!!.task
        assertEquals("completed", task.status)
        assertEquals("processing", task.transcribeStatus)
        assertEquals(45, task.transcribeProgress)
        assertEquals(1, repository.listTasks(status = "completed").total)
    }

    @Test
    fun `完成转写原子替换段落并更新字数`() {
        val id = completedTask()
        repository.beginTranscription(id)
        val paragraphs = listOf(
            NativeParagraph("$id-p0", "第一句", 0, 1_200),
            NativeParagraph("$id-p1", "第二句", 1_200, 2_400),
        )

        repository.completeTranscription(id, paragraphs)

        val result = repository.getTaskResult(id)!!
        assertEquals("completed", result.task.transcribeStatus)
        assertEquals(100, result.task.transcribeProgress)
        assertEquals(6, result.task.wordCount)
        assertEquals(listOf("第一句", "第二句"), result.paragraphs.map { it.text })
        assertEquals(listOf(0L, 1_200L), result.paragraphs.map { it.startMs })
    }

    @Test
    fun `失败转写保留已有文稿并记录原因`() {
        val id = completedTask()
        repository.completeTranscription(id, listOf(NativeParagraph("$id-p0", "旧文稿", 0, 1_000)))
        repository.beginTranscription(id)

        repository.failTranscription(id, "接口额度不足")

        val result = repository.getTaskResult(id)!!
        assertEquals("failed", result.task.transcribeStatus)
        assertEquals("接口额度不足", result.task.transcribeFailReason)
        assertEquals("旧文稿", result.paragraphs.single().text)
        assertNull(result.task.failReason)
    }

    private fun completedTask(): String {
        val record = repository.createLinkTask("https://v.douyin.com/abc/")
        val work = ResolvedWork(
            platform = "抖音",
            title = "视频",
            description = "",
            tags = emptyList(),
            assets = listOf(
                ResolvedAsset(
                    id = "a",
                    kind = "video",
                    title = "视频",
                    url = "https://media.example/a.mp4",
                    headers = emptyMap(),
                    mime = "video/mp4",
                    quality = "720p",
                    durationMs = 12_000,
                )
            ),
        )
        repository.completeWithWork(record.task.id, work)
        return record.task.id
    }
}
