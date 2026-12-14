package com.skyecqu.linkextractor.data

import java.io.File
import kotlin.io.path.createTempDirectory
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class MediaDownloaderTest {
    private lateinit var server: MockWebServer
    private lateinit var directory: File
    private lateinit var downloader: MediaDownloader

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        directory = createTempDirectory("media-downloader").toFile()
        downloader = MediaDownloader()
    }

    @After
    fun tearDown() {
        server.shutdown()
        directory.deleteRecursively()
    }

    @Test
    fun `完整下载写入临时文件并上报进度`() {
        server.enqueue(MockResponse().setBody("hello world").addHeader("Content-Length", "11"))
        val progress = mutableListOf<Int>()

        val result = downloader.download(
            url = server.url("/video.mp4").toString(),
            headers = mapOf("Referer" to "https://example.com/"),
            destination = File(directory, "video.mp4.part"),
            onProgress = { progress.add(it) },
        )

        assertEquals("hello world", result.file.readText())
        assertEquals(11, result.totalBytes)
        assertEquals(100, progress.last())
        val request = server.takeRequest()
        assertEquals(null, request.getHeader("Range"))
        assertEquals("https://example.com/", request.getHeader("Referer"))
        assertTrue(result.file.name.endsWith(".part"))
    }

    @Test
    fun `已有部分文件时使用 Range 续传`() {
        val destination = File(directory, "video.mp4.part")
        destination.writeText("hello ")
        server.enqueue(
            MockResponse()
                .setResponseCode(206)
                .setBody("world")
                .addHeader("Content-Range", "bytes 6-10/11")
                .addHeader("Content-Length", "5")
        )

        val result = downloader.download(server.url("/video.mp4").toString(), emptyMap(), destination) {}

        assertEquals("hello world", result.file.readText())
        assertEquals("bytes=6-", server.takeRequest().getHeader("Range"))
        assertTrue(result.resumed)
    }

    @Test
    fun `服务器忽略 Range 时覆盖旧临时文件重新下载`() {
        val destination = File(directory, "video.mp4.part")
        destination.writeText("old")
        server.enqueue(MockResponse().setBody("new").addHeader("Content-Length", "3"))

        val result = downloader.download(server.url("/video.mp4").toString(), emptyMap(), destination) {}

        assertEquals("new", result.file.readText())
        assertEquals("bytes=3-", server.takeRequest().getHeader("Range"))
    }
}
