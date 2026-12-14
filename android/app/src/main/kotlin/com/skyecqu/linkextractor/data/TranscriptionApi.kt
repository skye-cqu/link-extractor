package com.skyecqu.linkextractor.data

import java.io.File
import java.util.concurrent.TimeUnit
import kotlin.math.roundToLong
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import org.json.JSONObject

data class TranscriptSegment(
    val startMs: Long,
    val endMs: Long?,
    val text: String,
)

data class TranscriptionResult(
    val segments: List<TranscriptSegment>,
    val text: String,
)

/** OpenAI 兼容 /audio/transcriptions；不支持时间戳的服务商自动回退纯 JSON */
class TranscriptionApi(private val client: OkHttpClient = defaultClient()) {
    fun transcribe(file: File, config: JSONObject): TranscriptionResult {
        require(file.exists() && file.length() > 0L) { "音频文件为空" }
        require(file.length() <= MAX_FILE_BYTES) { "单个音频片段不能超过 25 MB" }
        val baseUrl = config.getString("baseUrl").trimEnd('/')
        val model = config.getString("transcribeModel")
        val apiKey = config.optString("apiKey").trim()
        var response = post(file, baseUrl, model, apiKey, verbose = true)
        if (response.first == 400 && shouldFallback(response.second)) {
            response = post(file, baseUrl, model, apiKey, verbose = false)
        }
        val (code, body) = response
        if (code !in 200..299) throw IllegalStateException(errorMessage(code, body))
        return parse(JSONObject(body))
    }

    private fun post(
        file: File,
        baseUrl: String,
        model: String,
        apiKey: String,
        verbose: Boolean,
    ): Pair<Int, String> {
        val builder = MultipartBody.Builder()
            .setType(MultipartBody.FORM)
            .addFormDataPart("file", "audio.m4a", file.asRequestBody("audio/mp4".toMediaType()))
            .addFormDataPart("model", model)
            .addFormDataPart("response_format", if (verbose) "verbose_json" else "json")
        if (verbose) builder.addFormDataPart("timestamp_granularities[]", "segment")
        val request = Request.Builder()
            .url("$baseUrl/audio/transcriptions")
            .header("User-Agent", "LinkExtractor-Android/1.0")
            .apply { if (apiKey.isNotBlank()) header("Authorization", "Bearer $apiKey") }
            .post(builder.build())
            .build()
        return client.newCall(request).execute().use { response ->
            response.code to response.body?.string().orEmpty()
        }
    }

    private fun parse(json: JSONObject): TranscriptionResult {
        val durationMs = (json.optDouble("duration", 0.0) * 1000).roundToLong()
        val segments = mutableListOf<TranscriptSegment>()
        val array = json.optJSONArray("segments")
        if (array != null) {
            for (index in 0 until array.length()) {
                val item = array.optJSONObject(index) ?: continue
                val text = item.optString("text").trim()
                if (text.isBlank()) continue
                segments += TranscriptSegment(
                    startMs = (item.optDouble("start", 0.0) * 1000).roundToLong(),
                    endMs = if (item.has("end")) (item.getDouble("end") * 1000).roundToLong() else null,
                    text = text,
                )
            }
        }
        val text = json.optString("text").trim()
        if (segments.isEmpty() && text.isNotBlank()) {
            segments += TranscriptSegment(0, durationMs.takeIf { it > 0 }, text)
        }
        return TranscriptionResult(
            segments = segments,
            text = text.ifBlank { segments.joinToString("") { it.text } },
        )
    }

    private fun shouldFallback(body: String): Boolean =
        body.contains("response_format", ignoreCase = true) ||
            body.contains("timestamp_granularities", ignoreCase = true)

    private fun errorMessage(code: Int, body: String): String {
        val detail = runCatching {
            JSONObject(body).optJSONObject("error")?.optString("message").orEmpty()
        }.getOrDefault("")
        val suffix = detail.take(180).let { if (it.isBlank()) "" else "：$it" }
        return when (code) {
            401, 403 -> "API Key 无效或没有权限$suffix"
            429 -> "转写请求过于频繁或额度不足，请稍后重试$suffix"
            else -> "转写接口失败（HTTP $code）$suffix"
        }
    }

    companion object {
        private const val MAX_FILE_BYTES = 25L * 1024 * 1024

        private fun defaultClient(): OkHttpClient = OkHttpClient.Builder()
            .followRedirects(false)
            .followSslRedirects(false)
            .connectTimeout(30, TimeUnit.SECONDS)
            .readTimeout(10, TimeUnit.MINUTES)
            .callTimeout(15, TimeUnit.MINUTES)
            .build()
    }
}
