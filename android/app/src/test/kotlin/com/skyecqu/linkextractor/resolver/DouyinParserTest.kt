package com.skyecqu.linkextractor.resolver

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DouyinParserTest {
    private val fixture = javaClass.getResource("/douyin_detail.json")!!.readText()

    @Test
    fun `解析标题简介标签和最高视频档`() {
        val work = DouyinParser().parseDetail(fixture)

        assertEquals("抖音", work.platform)
        assertEquals("1000万玩家实时排行榜：加分+查名次怎么1ms秒杀？", work.title)
        assertTrue(work.description.contains("有序数组搬移4200ms"))
        assertEquals(listOf("算法面试", "数据结构", "跳表", "Redis", "大厂面试"), work.tags)
        assertEquals(223_902L, work.durationMs)

        val video = work.assets.single { it.kind == "video" }
        assertEquals("720p", video.quality)
        assertEquals(6_635_003L, video.size)
        assertEquals(1_280, video.width)
        assertEquals(720, video.height)
        assertEquals("https://media.example/douyin-720.mp4", video.url)
        assertEquals("https://www.douyin.com/", video.headers["Referer"])
    }

    @Test
    fun `详情接口失败时不返回空作品`() {
        val error = runCatching { DouyinParser().parseDetail("{\"status_code\":1,\"aweme_detail\":null}") }.exceptionOrNull()

        assertTrue(error is ResolveException)
        assertEquals("抖音作品暂时无法读取，可能已被删除或限制访问", error?.message)
    }
}
