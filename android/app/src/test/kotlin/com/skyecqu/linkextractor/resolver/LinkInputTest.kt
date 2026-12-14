package com.skyecqu.linkextractor.resolver

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class LinkInputTest {
    @Test
    fun `从分享文案中提取第一个链接`() {
        val parsed = LinkInput.fromText("7.89 复制打开抖音看看这个视频 https://v.douyin.com/abc123/ 复制本条信息")

        assertEquals("https://v.douyin.com/abc123/", parsed.url)
        assertEquals(Platform.DOUYIN, parsed.platform)
    }

    @Test
    fun `子域名归入对应平台且汽水优先于抖音`() {
        assertEquals(Platform.DOUYIN, LinkInput.fromText("https://www.iesdouyin.com/share/video/123/").platform)
        assertEquals(Platform.QISHUI, LinkInput.fromText("https://qishui.douyin.com/s/iQfNnBfJ/").platform)
        assertEquals(Platform.BILIBILI, LinkInput.fromText("https://b23.tv/BV1qTyMz1EKj").platform)
    }

    @Test
    fun `拒绝本机和内网地址`() {
        listOf(
            "http://127.0.0.1/admin",
            "http://localhost:8080/video",
            "http://192.168.1.20/private",
            "http://[::1]/video"
        ).forEach { value ->
            val error = runCatching { LinkInput.fromText(value) }.exceptionOrNull()
            assertTrue("应拒绝 $value", error is ResolveException)
        }
    }

    @Test
    fun `没有 http 链接时给出可读错误`() {
        val error = runCatching { LinkInput.fromText("这是一段没有链接的文案") }.exceptionOrNull()

        assertTrue(error is ResolveException)
        assertEquals("没有识别到链接，请检查后重试", error?.message)
    }

    @Test
    fun `未适配平台不会被误判为抖音`() {
        val error = runCatching { LinkInput.fromText("https://example.com/video/123") }.exceptionOrNull()

        assertTrue(error is ResolveException)
        assertEquals("暂不支持该平台，请使用支持的分享链接", error?.message)
    }
}
