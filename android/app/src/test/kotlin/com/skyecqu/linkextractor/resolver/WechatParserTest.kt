package com.skyecqu.linkextractor.resolver

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class WechatParserTest {
    private val fixture = javaClass.getResource("/wechat_article.html")!!.readText()

    @Test
    fun `解析公开公众号正文和图片`() {
        val work = WechatParser().parsePage(fixture)

        assertEquals("微信公众号", work.platform)
        assertEquals("公开文章标题", work.title)
        assertTrue(work.description.contains("第一段正文"))
        assertTrue(work.description.contains("第二段正文"))
        assertEquals(2, work.images.size)
        assertEquals("https://media.example/wechat-1.png", work.images.first().url)
    }

    @Test
    fun `安全验证页停止解析`() {
        val body = "<html><title>安全验证</title><body>请完成验证后继续</body></html>"
        val error = runCatching { WechatParser().parsePage(body) }.exceptionOrNull()

        assertTrue(error is ResolveException)
        assertEquals("公众号文章触发了安全验证，已停止解析", error?.message)
    }
}
