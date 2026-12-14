package com.skyecqu.linkextractor.resolver

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test

class LiveLinkResolverTest {
    @Test
    fun `公开分享链接低频率实测`() {
        assumeTrue("显式传入 -PliveTests=true 才运行", System.getProperty("liveTests") == "true")
        val resolver = LinkResolver()
        val cases = listOf(
            Case("抖音", "https://v.douyin.com/TLZTzXm2Gas/", true),
            Case("快手", "https://v.m.chenzhongtech.com/fw/photo/3xaqufpe7jcdr9u", true),
            Case("哔哩哔哩", "https://www.bilibili.com/video/BV1qTyMz1EKj/", true),
            Case("红果短剧", "https://novelquickapp.com/s/m416hx3H3LI/", true),
            Case("网易云音乐", "https://163cn.tv/bm8gPfsA", true),
            Case("汽水音乐", "https://qishui.douyin.com/s/iQfNnBfJ/", false),
            Case("小宇宙", "https://www.xiaoyuzhoufm.com/episode/6888a0148e06fe8de74811af", true),
            Case("喜马拉雅", "https://www.ximalaya.com/sound/47740352/", true),
            Case("微信公众号", "https://mp.weixin.qq.com/s/dsBTFuuSaRnXcxjG85rQmw", false),
        )
        val results = mutableListOf<String>()
        val failures = mutableListOf<String>()
        cases.forEach { case ->
            val started = System.currentTimeMillis()
            try {
                val work = resolver.resolve(case.url)
                assertEquals(case.platform, work.platform)
                assertTrue("标题不能为空", work.title.isNotBlank())
                if (case.expectMedia) {
                    assertTrue("${case.platform} 应返回媒体或图片", work.assets.isNotEmpty() || work.images.isNotEmpty())
                }
                if (case.platform == "汽水音乐") {
                    assertTrue("匿名试听边界必须保留", work.assets.isEmpty())
                    assertTrue(work.notice?.contains("试听") == true)
                }
                if (case.platform == "微信公众号") {
                    assertTrue("公众号应返回正文或图片", work.description.isNotBlank() || work.images.isNotEmpty())
                }
                val probes = work.assets.take(3).map { asset ->
                    Triple(asset.quality, asset.url, asset.headers)
                } + work.images.take(3).map { image ->
                    Triple("image", image.url, image.headers)
                }
                probes.forEach { (label, url, headers) ->
                    val probe = HttpFetcher().probeMedia(url, headers)
                    assertTrue("${case.platform} $label 应返回 200/206，实际 ${probe.statusCode}", probe.statusCode in setOf(200, 206))
                }
                val line = "PASS ${case.platform} | ${System.currentTimeMillis() - started}ms | ${work.title} | assets=${work.assets.size} images=${work.images.size} probes=${probes.size}"
                println("LIVE_RESULT $line")
                results += line
            } catch (error: Throwable) {
                val line = "FAIL ${case.platform} | ${System.currentTimeMillis() - started}ms | ${error.message}"
                println("LIVE_RESULT $line")
                results += line
                failures += line
            }
        }
        println("LIVE_SUMMARY ${results.size} cases, ${failures.size} failures")
        assertTrue("真实链接验收失败：${failures.joinToString("; ")}", failures.isEmpty())
    }

    private data class Case(
        val platform: String,
        val url: String,
        val expectMedia: Boolean,
    )
}
