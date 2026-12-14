package com.skyecqu.linkextractor.resolver

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class HongguoParserTest {
    private val fixture = javaClass.getResource("/hongguo_player.html")!!.readText()

    @Test
    fun `解析 SSR 直出的剧集信息和第 1 集视频`() {
        val work = HongguoParser().parsePage(fixture)

        assertEquals("红果短剧", work.platform)
        assertEquals("诱桃", work.title)
        assertTrue(work.description.contains("女教师季桃"))
        assertEquals(listOf("爱情", "乡村爱情", "日久生情"), work.tags)
        assertEquals(145_000L, work.durationMs)
        val video = work.assets.single()
        assertEquals("360p", video.quality)
        assertEquals("https://media.example/hongguo-360.mp4", video.url)
    }

    @Test
    fun `识别分享页的 video_series_id 参数`() {
        assertEquals(
            "7704216043958324249",
            hongguoSeriesId("https://novelquickapp.com/hongguo/ug/pages/video-detail-share?video_series_id=7704216043958324249&share_type=1")
        )
    }

    @Test
    fun `页面未直出播放地址时停止而不是伪造签名`() {
        val body = fixture.replace(",\"contentUrl\":\"https://media.example/hongguo-360.mp4\"", "")
        val error = runCatching { HongguoParser().parsePage(body) }.exceptionOrNull()

        assertTrue(error is ResolveException)
        assertEquals("该剧集页面未公开播放地址，当前仅支持 SSR 直出的第 1 集", error?.message)
    }
}
