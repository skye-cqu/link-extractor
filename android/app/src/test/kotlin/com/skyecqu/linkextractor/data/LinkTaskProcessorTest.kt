package com.skyecqu.linkextractor.data

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.skyecqu.linkextractor.resolver.ResolveException
import com.skyecqu.linkextractor.resolver.ResolvedWork
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [29])
class LinkTaskProcessorTest {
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
    fun `解析成功后写入结果并返回成功`() {
        val record = repository.createLinkTask("https://v.douyin.com/abc/")
        val processor = LinkTaskProcessor(repository) {
            ResolvedWork("抖音", "后台结果", "简介", emptyList(), emptyList())
        }

        assertTrue(processor.process(record.task.id))
        assertEquals("completed", repository.getTask(record.task.id)!!.task.status)
        assertEquals("后台结果", repository.getTaskResult(record.task.id)!!.task.title)
    }

    @Test
    fun `解析失败写入可读原因并返回失败`() {
        val record = repository.createLinkTask("https://v.douyin.com/abc/")
        val processor = LinkTaskProcessor(repository) {
            throw ResolveException("测试解析失败")
        }

        assertFalse(processor.process(record.task.id))
        val task = repository.getTask(record.task.id)!!.task
        assertEquals("failed", task.status)
        assertEquals("测试解析失败", task.failReason)
    }

    @Test
    fun `任务取消后不再启动解析`() {
        val record = repository.createLinkTask("https://v.douyin.com/abc/")
        repository.cancelTask(record.task.id)
        var called = false
        val processor = LinkTaskProcessor(repository) {
            called = true
            ResolvedWork("抖音", "不应出现", "", emptyList(), emptyList())
        }

        assertTrue(processor.process(record.task.id))
        assertFalse(called)
        assertEquals("canceled", repository.getTask(record.task.id)!!.task.status)
    }

    @Test
    fun `解析期间取消不会被迟到结果覆盖`() {
        val record = repository.createLinkTask("https://v.douyin.com/abc/")
        val processor = LinkTaskProcessor(repository) {
            repository.cancelTask(record.task.id)
            ResolvedWork("抖音", "迟到结果", "", emptyList(), emptyList())
        }

        assertTrue(processor.process(record.task.id))
        val task = repository.getTask(record.task.id)!!.task
        assertEquals("canceled", task.status)
        assertEquals("正在识别链接", task.title)
    }
}
