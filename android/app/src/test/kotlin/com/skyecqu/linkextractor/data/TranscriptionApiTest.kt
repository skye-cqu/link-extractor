package com.skyecqu.linkextractor.data

import java.io.File
import java.util.concurrent.TimeUnit
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class TranscriptionApiTest {
    private lateinit var server: MockWebServer
    private lateinit var api: TranscriptionApi

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        api = TranscriptionApi(
            OkHttpClient.Builder()
                .connectTimeout(5, TimeUnit.SECONDS)
                .readTimeout(5, TimeUnit.SECONDS)
                .build()
        )
    }

    @After
    fun tearDown() {
        server.shutdown()
    }

    @Test
    fun `发送兼容 multipart 请求并解析时间戳`() {
        server.enqueue(
            MockResponse().setHeader("Content-Type", "application/json").setBody(
                JSONObject()
                    .put("text", "你好世界")
                    .put("duration", 2.5)
                    .put(
                        "segments",
                        org.json.JSONArray().put(
                            JSONObject().put("start", 0.0).put("end", 1.2).put("text", "你好")
                        ).put(
                            JSONObject().put("start", 1.2).put("end", 2.5).put("text", "世界")
                        )
                    )
                    .toString()
            )
        )
        val file = File.createTempFile("transcription", ".m4a").apply { writeBytes(byteArrayOf(1, 2, 3)) }

        val result = api.transcribe(file, config())

        val request = server.takeRequest(5, TimeUnit.SECONDS)!!
        assertEquals("/v1/audio/transcriptions", request.path)
        assertEquals("Bearer sk-test", request.getHeader("Authorization"))
        val body = request.body.readUtf8()
        assertTrue(body.contains("name=\"model\""))
        assertTrue(body.contains("whisper-1"))
        assertTrue(body.contains("filename=\"audio.m4a\""))
        assertTrue(body.contains("verbose_json"))
        assertEquals(listOf("你好", "世界"), result.segments.map { it.text })
        assertEquals(listOf(0L, 1_200L), result.segments.map { it.startMs })
        assertEquals(listOf(1_200L, 2_500L), result.segments.map { it.endMs })
        file.delete()
    }

    @Test
    fun `服务端不支持详细时间戳时回退纯 JSON`() {
        server.enqueue(MockResponse().setResponseCode(400).setBody("{\"error\":{\"message\":\"response_format must be json\"}}"))
        server.enqueue(MockResponse().setBody("{\"text\":\"你好\"}"))
        val file = File.createTempFile("transcription", ".m4a").apply { writeBytes(byteArrayOf(1)) }

        val result = api.transcribe(file, config())

        assertEquals(2, server.requestCount)
        assertEquals("你好", result.segments.single().text)
        val first = server.takeRequest(5, TimeUnit.SECONDS)!!
        val retry = server.takeRequest(5, TimeUnit.SECONDS)!!
        assertTrue(first.body.readUtf8().contains("verbose_json"))
        val retryBody = retry.body.readUtf8()
        assertFalse(retryBody.contains("verbose_json"))
        assertTrue(retryBody, retryBody.contains("name=\"response_format\""))
        assertTrue(retryBody, retryBody.contains("\r\n\r\njson"))
        file.delete()
    }

    @Test
    fun `没有人声时返回空文稿而不是报错`() {
        server.enqueue(MockResponse().setBody("{\"text\":\"\",\"segments\":[]}"))
        val file = File.createTempFile("transcription", ".m4a").apply { writeBytes(byteArrayOf(1)) }

        val result = api.transcribe(file, config())

        assertTrue(result.segments.isEmpty())
        assertEquals("", result.text)
        file.delete()
    }

    @Test(expected = IllegalStateException::class)
    fun `密钥无效时给出可读错误`() {
        server.enqueue(MockResponse().setResponseCode(401).setBody("{\"error\":{\"message\":\"invalid key\"}}"))
        val file = File.createTempFile("transcription", ".m4a").apply { writeBytes(byteArrayOf(1)) }

        api.transcribe(file, config())
    }

    private fun config(): JSONObject = JSONObject()
        .put("baseUrl", server.url("/v1").toString().trimEnd('/'))
        .put("apiKey", "sk-test")
        .put("transcribeModel", "whisper-1")
}
