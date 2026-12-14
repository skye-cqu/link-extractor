package com.skyecqu.linkextractor.resolver

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class QishuiParserTest {
    private val fixture = javaClass.getResource("/qishui_track.html")!!.readText()

    @Test
    fun `解析歌曲信息歌词并遵守匿名试听边界`() {
        val work = QishuiParser().parsePage(fixture)

        assertEquals("汽水音乐", work.platform)
        assertEquals("矛盾", work.title)
        assertTrue(work.description.contains("z²"))
        assertTrue(work.description.contains("第一句歌词"))
        assertEquals(listOf("流行"), work.tags)
        assertEquals(157_000L, work.durationMs)
        assertEquals("https://media.example/qishui-cover.jpg", work.coverUrl)
        assertTrue("匿名仅试听时不能暴露整曲直链", work.assets.isEmpty())
        assertEquals("该歌曲匿名仅开放试听片段，当前不提供整曲下载", work.notice)
    }
}
