package com.skyecqu.linkextractor.resolver

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BilibiliParserTest {
    private val view = javaClass.getResource("/bilibili_view.json")!!.readText()
    private val tags = javaClass.getResource("/bilibili_tags.json")!!.readText()
    private val play = javaClass.getResource("/bilibili_playurl.json")!!.readText()

    @Test
    fun `解析标题简介标签和匿名可用的视频音轨`() {
        val work = BilibiliParser().parse(view, tags, play)

        assertEquals("哔哩哔哩", work.platform)
        assertEquals("被嫌弃的番茄的一生：它到底背过多少黑锅？", work.title)
        assertEquals(listOf("番茄", "食物驯化"), work.tags)
        assertEquals(415_000L, work.durationMs)

        val video = work.assets.single { it.kind == "video" }
        assertEquals("480p", video.quality)
        assertEquals("https://media.example/bili-480.m4s", video.url)
        assertEquals("https://www.bilibili.com/", video.headers["Referer"])

        val audio = work.assets.single { it.kind == "audio" }
        assertEquals("192kbps", audio.quality)
        assertEquals("https://media.example/bili-audio.m4s", audio.url)
    }

    @Test
    fun `接口业务失败时不返回空作品`() {
        val error = runCatching {
            BilibiliParser().parse("{\"code\":-404,\"message\":\"不存在\"}", tags, play)
        }.exceptionOrNull()

        assertTrue(error is ResolveException)
        assertEquals("哔哩哔哩作品暂时无法读取，可能已被删除或限制访问", error?.message)
    }
}
