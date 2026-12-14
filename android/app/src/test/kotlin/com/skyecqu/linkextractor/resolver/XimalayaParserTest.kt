package com.skyecqu.linkextractor.resolver

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class XimalayaParserTest {
    private val fixture = javaClass.getResource("/ximalaya_track.json")!!.readText()

    @Test
    fun `解析免费声音信息与音频`() {
        val work = XimalayaParser().parse(fixture)

        assertEquals("喜马拉雅", work.platform)
        assertEquals("261.唐诗三百首.卷八.送孟浩然之广陵.李白", work.title)
        assertEquals("唐诗三百首", work.description)
        assertEquals(93_000L, work.durationMs)
        assertEquals("https://media.example/ximalaya.m4a", work.assets.single().url)
        assertEquals("64kbps", work.assets.single().quality)
    }

    @Test
    fun `付费声音不会返回音频`() {
        val paid = fixture.replace("\"is_paid\": false", "\"is_paid\": true")
        val error = runCatching { XimalayaParser().parse(paid) }.exceptionOrNull()

        assertTrue(error is ResolveException)
        assertEquals("这个声音需要付费，当前只支持公开免费声音", error?.message)
    }
}
