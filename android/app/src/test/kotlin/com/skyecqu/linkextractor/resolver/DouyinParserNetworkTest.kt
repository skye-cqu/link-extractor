package com.skyecqu.linkextractor.resolver

import java.util.concurrent.TimeUnit
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class DouyinParserNetworkTest {
    @get:Rule
    val server = MockWebServer()

    private val fixture = javaClass.getResource("/douyin_detail.json")!!.readText()

    @Test
    fun `短链跳转后请求匿名详情接口`() {
        server.enqueue(MockResponse().setResponseCode(302).setHeader("Location", "/share/video/7717680352180866358/"))
        server.enqueue(MockResponse().setBody("<html>share page</html>"))
        server.enqueue(MockResponse().setBody(fixture))
        val client = OkHttpClient.Builder().followRedirects(false).callTimeout(5, TimeUnit.SECONDS).build()
        val parser = DouyinParser(HttpFetcher(client)) { id ->
            server.url("/aweme/detail?aweme_id=$id").toString()
        }

        val work = parser.resolve(server.url("/abc123").toString())

        assertEquals("抖音", work.platform)
        server.takeRequest()
        server.takeRequest()
        val detail = server.takeRequest()
        assertEquals("/aweme/detail?aweme_id=7717680352180866358", detail.path)
        assertEquals("https://open.douyin.com/", detail.getHeader("Referer"))
        assertEquals("https://open.douyin.com", detail.getHeader("Origin"))
        assertTrue(detail.getHeader("User-Agent")!!.contains("Chrome"))
    }
}
