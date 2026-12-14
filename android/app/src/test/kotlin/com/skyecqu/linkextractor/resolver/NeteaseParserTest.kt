package com.skyecqu.linkextractor.resolver

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class NeteaseParserTest {
    private val detail = javaClass.getResource("/netease_detail.json")!!.readText()
    private val lyric = javaClass.getResource("/netease_lyric.json")!!.readText()

    @Test
    fun `解析免费歌曲信息歌词和外链音频`() {
        val work = NeteaseParser().parse(detail, lyric, "https://media.example/netease.mp3")

        assertEquals("网易云音乐", work.platform)
        assertEquals("1937", work.title)
        assertTrue(work.description.contains("Multi-Ego 猫踢狗 乐队"))
        assertTrue(work.description.contains("[00:12.00]战火"))
        assertEquals(318_406L, work.durationMs)
        val audio = work.assets.single()
        assertEquals("audio", audio.kind)
        assertEquals("https://media.example/netease.mp3", audio.url)
        assertEquals("标准", audio.quality)
    }

    @Test
    fun `会员歌曲不会绕过付费限制`() {
        val vip = detail.replace("\"fee\": 0", "\"fee\": 1")
        val error = runCatching { NeteaseParser().parse(vip, lyric, "https://media.example/vip.mp3") }.exceptionOrNull()

        assertTrue(error is ResolveException)
        assertEquals("这首歌需要会员，当前只支持匿名可播放的免费歌曲", error?.message)
    }
}
