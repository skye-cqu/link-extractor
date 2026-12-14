package com.skyecqu.linkextractor.resolver

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class XiaoyuzhouParserTest {
    private val fixture = javaClass.getResource("/xiaoyuzhou_episode.html")!!.readText()

    @Test
    fun `解析公开单集简介和音频`() {
        val work = XiaoyuzhouParser().parsePage(fixture)

        assertEquals("小宇宙", work.platform)
        assertEquals("E139 测试单集", work.title)
        assertTrue(work.description.contains("本期节目"))
        assertTrue(work.description.contains("时间轴"))
        assertEquals(8_300_000L, work.durationMs)
        assertEquals("https://media.example/episode.m4a", work.assets.single().url)
        assertEquals("https://media.example/episode.png", work.coverUrl)
    }

    @Test
    fun `付费或私密单集不会返回音频`() {
        val body = fixture.replace("\"payType\": \"FREE\"", "\"payType\": \"PAID\"")
        val error = runCatching { XiaoyuzhouParser().parsePage(body) }.exceptionOrNull()

        assertTrue(error is ResolveException)
        assertEquals("这个单集需要付费或登录，当前只支持公开免费单集", error?.message)
    }
}
