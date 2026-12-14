package com.skyecqu.linkextractor.data

import android.content.Context
import android.provider.MediaStore
import androidx.test.core.app.ApplicationProvider
import java.io.File
import kotlin.io.path.createTempDirectory
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [29])
class MediaStoreExporterTest {
    private lateinit var context: Context
    private lateinit var directory: File
    private lateinit var exporter: MediaStoreExporter

    @Before
    fun setUp() {
        context = ApplicationProvider.getApplicationContext()
        directory = createTempDirectory("media-store").toFile()
        exporter = MediaStoreExporter(context)
    }

    @After
    fun tearDown() {
        directory.deleteRecursively()
    }

    @Test
    fun `视频保存到专属文件夹并发布到相册`() {
        val source = File(directory, "video.part").apply { writeText("video-bytes") }

        val uri = exporter.export(source, "video", "测试: 视频/1", "video/mp4")

        assertNotNull(uri)
        context.contentResolver.query(
            uri,
            arrayOf(
                MediaStore.Video.Media.DISPLAY_NAME,
                MediaStore.Video.Media.RELATIVE_PATH,
                MediaStore.Video.Media.IS_PENDING,
            ),
            null,
            null,
            null
        )?.use { cursor ->
            cursor.moveToFirst()
            assertEquals("测试_视频_1.mp4", cursor.getString(0))
            assertEquals("Movies/链接提取/", cursor.getString(1))
            assertEquals(0, cursor.getInt(2))
        }
        assertEquals("video-bytes", context.contentResolver.openInputStream(uri)?.bufferedReader()?.readText())
    }

    @Test
    fun `图片使用图片文件夹且文件名扩展名正确`() {
        val source = File(directory, "image.part").apply { writeBytes(byteArrayOf(1, 2, 3)) }

        val uri = exporter.export(source, "image", "封面", "image/jpeg", index = 2)

        context.contentResolver.query(
            uri,
            arrayOf(MediaStore.Images.Media.DISPLAY_NAME, MediaStore.Images.Media.RELATIVE_PATH),
            null,
            null,
            null
        )?.use { cursor ->
            cursor.moveToFirst()
            assertEquals("封面_2.jpg", cursor.getString(0))
            assertEquals("Pictures/链接提取/", cursor.getString(1))
        }
    }
}
