package com.skyecqu.linkextractor.resolver

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ResolverJsonTest {
    @Test
    fun `解析结果转成 Capacitor 可传递的 JSON`() {
        val work = ResolvedWork(
            platform = "抖音",
            title = "测试作品",
            description = "简介",
            tags = listOf("标签"),
            assets = listOf(
                ResolvedAsset(
                    id = "asset-1",
                    kind = "video",
                    title = "测试作品",
                    url = "https://media.example/video.mp4",
                    headers = mapOf("Referer" to "https://www.douyin.com/"),
                    mime = "video/mp4",
                    quality = "720p",
                    size = 1234,
                    durationMs = 5678,
                    width = 1280,
                    height = 720,
                )
            ),
            images = listOf(ResolvedImage("image-1", "https://media.example/1.webp")),
            durationMs = 5678,
            coverUrl = "https://media.example/cover.jpg",
            notice = "测试提示",
        )

        val json = work.toJsonObject()
        val asset = json.getJSONArray("assets").getJSONObject(0)

        assertEquals("抖音", json.getString("platform"))
        assertEquals("测试作品", json.getString("title"))
        assertEquals("标签", json.getJSONArray("tags").getString(0))
        assertEquals("https://media.example/video.mp4", asset.getString("url"))
        assertEquals("https://www.douyin.com/", asset.getJSONObject("headers").getString("Referer"))
        assertEquals(1234L, asset.getLong("size"))
        assertEquals("https://media.example/1.webp", json.getJSONArray("images").getJSONObject(0).getString("url"))
        assertEquals("测试提示", json.getString("notice"))
        assertTrue(json.has("coverUrl"))
    }
}
