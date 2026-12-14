package com.skyecqu.linkextractor.resolver

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class KuaishouParserTest {
    private val fixture = javaClass.getResource("/kuaishou_photo.json")!!.readText()

    @Test
    fun `解析手机分享页的视频和封面`() {
        val work = KuaishouParser().parsePage("<script>window.INIT_STATE=$fixture</script>")

        assertEquals("快手", work.platform)
        assertEquals("#赚钱小游戏 #热门小游戏 左下角玩游戏 真的可以!", work.title)
        assertEquals(39_879L, work.durationMs)
        val video = work.assets.single { it.kind == "video" }
        assertEquals("原画", video.quality)
        assertEquals("https://media.example/kuaishou.mp4", video.url)
        assertEquals("https://media.example/kuaishou-cover.jpg", work.coverUrl)
    }

    @Test
    fun `图集作品返回全部图片而不是空视频`() {
        val body = """
            <script>window.INIT_STATE={
              "photoPage": {
                "result": 1,
                "photo": {
                  "caption": "三张旅行照片",
                  "photoType": "ATLAS",
                  "ext_params": {"atlas": {"cdn": "media.example", "list": ["1.jpg", "2.jpg", "3.jpg"]}}
                }
              }
            }</script>
        """.trimIndent()

        val work = KuaishouParser().parsePage(body)

        assertEquals(3, work.images.size)
        assertEquals(listOf("1.jpg", "2.jpg", "3.jpg"), work.images.map { it.url.substringAfterLast('/') })
        assertTrue(work.assets.isEmpty())
    }

    @Test
    fun `登录或验证页不会返回空作品`() {
        val error = runCatching { KuaishouParser().parsePage("<html>请验证后继续</html>") }.exceptionOrNull()

        assertTrue(error is ResolveException)
        assertEquals("快手作品暂时无法读取，可能已被删除或需要验证", error?.message)
    }
}
