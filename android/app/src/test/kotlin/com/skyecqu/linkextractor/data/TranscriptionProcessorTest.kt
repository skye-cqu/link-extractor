package com.skyecqu.linkextractor.data

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.skyecqu.linkextractor.resolver.ResolvedAsset
import com.skyecqu.linkextractor.resolver.ResolvedWork
import java.io.File
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [29])
class TranscriptionProcessorTest {
    private lateinit var context: Context
    private lateinit var repository: TaskRepository

    @Before
    fun setUp() {
        context = ApplicationProvider.getApplicationContext()
        repository = TaskRepository(TaskDatabase.createInMemory(context))
    }

    @After
    fun tearDown() {
        repository.close()
    }

    @Test
    fun `小音频直接转写并写入时间戳`() {
        val id = completedTask(kind = "audio", durationMs = 12_000)
        val uploads = mutableListOf<String>()
        val processor = processor(
            work = work(kind = "audio", durationMs = 12_000),
            download = { _, _, destination, _ ->
                destination.writeBytes(byteArrayOf(1, 2, 3))
                MediaDownloadResult(destination, 3, false)
            },
            transcribe = { file, _ ->
                uploads += file.name
                TranscriptionResult(listOf(TranscriptSegment(0, 1_000, "你好")), "你好")
            },
        )

        processor.process(id, "a")

        assertEquals(1, uploads.size)
        val result = repository.getTaskResult(id)!!
        assertEquals("completed", result.task.transcribeStatus)
        assertEquals("你好", result.paragraphs.single().text)
        assertEquals(0L, result.paragraphs.single().startMs)
    }

    @Test
    fun `长视频提取音轨后分段转写并偏移时间戳`() {
        val id = completedTask(kind = "video", durationMs = 20 * 60_000L)
        val clips = mutableListOf<Pair<Long, Long>>()
        val processor = processor(
            work = work(kind = "video", durationMs = 20 * 60_000L),
            download = { _, _, destination, _ ->
                destination.writeBytes(byteArrayOf(1, 2, 3))
                MediaDownloadResult(destination, 3, false)
            },
            extractAudio = { _, _, output -> output.writeBytes(ByteArray(20 * 1024 * 1024 + 1)) },
            clipAudio = { _, _, output, startMs, endMs ->
                clips += startMs to endMs
                output.writeBytes(byteArrayOf(1, 2, 3))
            },
            transcribe = { file, _ ->
                TranscriptionResult(listOf(TranscriptSegment(0, 1_000, file.name)), file.name)
            },
        )

        processor.process(id, "a")

        assertEquals(3, clips.size)
        assertEquals(0L to 480_000L, clips[0])
        assertEquals(480_000L to 960_000L, clips[1])
        assertEquals(960_000L to 1_200_000L, clips[2])
        val result = repository.getTaskResult(id)!!
        assertEquals(listOf(0L, 480_000L, 960_000L), result.paragraphs.map { it.startMs })
    }

    @Test
    fun `没有人声时完成转写但不产生段落`() {
        val id = completedTask(kind = "audio", durationMs = 5_000)
        val processor = processor(
            work = work(kind = "audio", durationMs = 5_000),
            download = { _, _, destination, _ ->
                destination.writeBytes(byteArrayOf(1))
                MediaDownloadResult(destination, 1, false)
            },
            transcribe = { _, _ -> TranscriptionResult(emptyList(), "") },
        )

        processor.process(id, "a")

        val result = repository.getTaskResult(id)!!
        assertEquals("completed", result.task.transcribeStatus)
        assertEquals(0, result.task.wordCount)
        assertTrue(result.paragraphs.isEmpty())
    }

    @Test
    fun `接口失败只标记转写失败并保留作品记录`() {
        val id = completedTask(kind = "audio", durationMs = 5_000)
        val processor = processor(
            work = work(kind = "audio", durationMs = 5_000),
            download = { _, _, destination, _ ->
                destination.writeBytes(byteArrayOf(1))
                MediaDownloadResult(destination, 1, false)
            },
            transcribe = { _, _ -> throw IllegalStateException("接口额度不足") },
        )

        try {
            processor.process(id, "a")
            throw AssertionError("应当转写失败")
        } catch (_: IllegalStateException) {
            // 预期失败
        }

        val result = repository.getTaskResult(id)!!
        assertEquals("completed", result.task.status)
        assertEquals("failed", result.task.transcribeStatus)
        assertEquals("接口额度不足", result.task.transcribeFailReason)
    }

    private fun processor(
        work: ResolvedWork,
        download: (String, Map<String, String>, File, (Int) -> Unit) -> MediaDownloadResult,
        extractAudio: (Context, File, File) -> Unit = { _, _, output -> output.writeBytes(byteArrayOf(1, 2, 3)) },
        clipAudio: (Context, File, File, Long, Long) -> Unit = { _, _, output, _, _ -> output.writeBytes(byteArrayOf(1, 2, 3)) },
        transcribe: (File, JSONObject) -> TranscriptionResult,
    ): TranscriptionProcessor = TranscriptionProcessor(
        context = context,
        repository = repository,
        config = {
            JSONObject()
                .put("baseUrl", "https://api.example.com/v1")
                .put("apiKey", "sk-test")
                .put("transcribeModel", "whisper-1")
        },
        resolver = { work },
        download = download,
        extractAudio = extractAudio,
        clipAudio = clipAudio,
        transcribe = transcribe,
    )

    private fun completedTask(kind: String, durationMs: Long): String {
        val record = repository.createLinkTask("https://v.douyin.com/abc/")
        repository.completeWithWork(record.task.id, work(kind, durationMs))
        return record.task.id
    }

    private fun work(kind: String, durationMs: Long): ResolvedWork = ResolvedWork(
        platform = "抖音",
        title = "作品",
        description = "",
        tags = emptyList(),
        assets = listOf(
            ResolvedAsset(
                id = "a",
                kind = kind,
                title = "媒体",
                url = "https://media.example/a.${if (kind == "video") "mp4" else "m4a"}",
                headers = emptyMap(),
                mime = if (kind == "video") "video/mp4" else "audio/mp4",
                quality = "原始",
                durationMs = durationMs,
            )
        ),
    )
}
