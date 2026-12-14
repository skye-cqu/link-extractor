package com.skyecqu.linkextractor.resolver

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class LinkResolverTest {
    private fun work(platform: String) = ResolvedWork(
        platform = platform,
        title = platform,
        description = "",
        tags = emptyList(),
        assets = emptyList(),
    )

    @Test
    fun `按链接域名分发到对应平台解析器`() {
        val resolver = LinkResolver(
            douyin = { work("抖音") },
            kuaishou = { work("快手") },
            bilibili = { work("哔哩哔哩") },
            hongguo = { work("红果短剧") },
            netease = { work("网易云音乐") },
            qishui = { work("汽水音乐") },
            xiaoyuzhou = { work("小宇宙") },
            ximalaya = { work("喜马拉雅") },
            wechat = { work("微信公众号") },
        )

        assertEquals("抖音", resolver.resolve("https://v.douyin.com/abc/").platform)
        assertEquals("快手", resolver.resolve("https://v.m.chenzhongtech.com/fw/photo/abc").platform)
        assertEquals("哔哩哔哩", resolver.resolve("https://b23.tv/BV1qTyMz1EKj").platform)
        assertEquals("红果短剧", resolver.resolve("https://novelquickapp.com/s/abc/").platform)
        assertEquals("网易云音乐", resolver.resolve("https://163cn.tv/bm8gPfsA").platform)
        assertEquals("汽水音乐", resolver.resolve("https://qishui.douyin.com/s/iQfNnBfJ/").platform)
        assertEquals("小宇宙", resolver.resolve("https://www.xiaoyuzhoufm.com/episode/abc").platform)
        assertEquals("喜马拉雅", resolver.resolve("https://www.ximalaya.com/sound/47740352/").platform)
        assertEquals("微信公众号", resolver.resolve("https://mp.weixin.qq.com/s/abc").platform)
    }

    @Test
    fun `小红书缺少有效分享样本时明确停止`() {
        val error = runCatching { LinkResolver().resolve("https://www.xiaohongshu.com/explore/abc") }.exceptionOrNull()

        assertTrue(error is ResolveException)
        assertEquals("小红书链接需要 App 分享 token，当前匿名无法解析", error?.message)
    }
}
