package com.skyecqu.linkextractor.resolver

import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.util.concurrent.TimeUnit
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class HttpFetcherTest {
    @get:Rule
    val server = MockWebServer()

    private fun fetcher() = HttpFetcher(
        OkHttpClient.Builder()
            .followRedirects(false)
            .callTimeout(5, TimeUnit.SECONDS)
            .build()
    )

    @Test
    fun `跟随同站点重定向并返回最终地址`() {
        server.enqueue(MockResponse().setResponseCode(302).setHeader("Location", "/final"))
        server.enqueue(MockResponse().setBody("ok"))

        val result = fetcher().get(server.url("/start").toString())

        assertEquals("ok", result.body)
        assertEquals(server.url("/final").toString(), result.finalUrl)
        assertEquals(2, server.requestCount)
    }

    @Test
    fun `拒绝重定向到本机地址`() {
        server.enqueue(MockResponse().setResponseCode(302).setHeader("Location", "http://127.0.0.1:${server.port}/private"))

        val error = runCatching { fetcher().get(server.url("/start").toString()) }.exceptionOrNull()

        assertTrue(error is ResolveException)
        assertEquals("链接跳转到了不允许的地址", error?.message)
        assertEquals(1, server.requestCount)
    }

    @Test
    fun `解析媒体直链时只请求头并带上 Range`() {
        server.enqueue(MockResponse().setResponseCode(302).setHeader("Location", "/media.mp3"))
        server.enqueue(MockResponse().setBody("audio-bytes"))

        val finalUrl = fetcher().resolveFinalUrl(server.url("/outer").toString())

        assertEquals(server.url("/media.mp3").toString(), finalUrl)
        assertEquals("bytes=0-0", server.takeRequest().getHeader("Range"))
        assertEquals("bytes=0-0", server.takeRequest().getHeader("Range"))
    }

    @Test
    fun `媒体探测只读取响应头并返回总大小`() {
        server.enqueue(
            MockResponse()
                .setResponseCode(206)
                .setHeader("Content-Type", "video/mp4")
                .setHeader("Content-Range", "bytes 0-0/6635003")
                .setBody("x")
        )

        val probe = fetcher().probeMedia(server.url("/video.mp4").toString())

        assertEquals(206, probe.statusCode)
        assertEquals("video/mp4", probe.contentType)
        assertEquals(6_635_003L, probe.contentLength)
    }

    @Test
    fun `非成功响应给出 HTTP 状态`() {
        server.enqueue(MockResponse().setResponseCode(429).setBody("too many requests"))

        val error = runCatching { fetcher().get(server.url("/start").toString()) }.exceptionOrNull()

        assertTrue(error is ResolveException)
        assertEquals("请求过于频繁，请稍后重试（HTTP 429）", error?.message)
    }

    @Test
    fun `有界读取不依赖 Android 33 才提供的 readNBytes`() {
        val source = object : InputStream() {
            private val bytes = "ok".toByteArray()
            private var position = 0

            override fun read(): Int = if (position < bytes.size) bytes[position++].toInt() and 0xff else -1

            override fun read(buffer: ByteArray, offset: Int, length: Int): Int {
                if (position >= bytes.size) return -1
                val count = minOf(length, bytes.size - position)
                bytes.copyInto(buffer, offset, position, position + count)
                position += count
                return count
            }

            override fun readNBytes(max: Int): ByteArray = error("不应调用 readNBytes")
        }

        assertEquals("ok", String(readBounded(source, 10), Charsets.UTF_8))
    }

    @Test
    fun `有界读取在超过上限时保留一个字节用于判断`() {
        val source = ByteArrayOutputStream().apply { write(ByteArray(11)) }.toByteArray().inputStream()

        assertEquals(11, readBounded(source, 10).size)
    }
}
