package com.skyecqu.linkextractor.data

import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant

data class NativeTask(
    val id: String,
    val source: String,
    val title: String,
    val status: String,
    val stage: String? = null,
    val progress: Int = 0,
    val failReason: String? = null,
    val fileUrl: String? = null,
    val fileName: String? = null,
    val fileSize: Long? = null,
    val durationSec: Int? = null,
    val pageCount: Int? = null,
    val wordCount: Int? = null,
    val extract: String = "all",
    val createdAt: String,
    val completedAt: String? = null,
    val transcribeStatus: String? = null,
    val transcribeProgress: Int = 0,
    val transcribeFailReason: String? = null,
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("source", source)
        put("title", title)
        put("status", status)
        stage?.let { put("stage", it) }
        put("progress", progress)
        failReason?.let { put("failReason", it) }
        fileUrl?.let { put("fileUrl", it) }
        fileName?.let { put("fileName", it) }
        fileSize?.let { put("fileSize", it) }
        durationSec?.let { put("durationSec", it) }
        pageCount?.let { put("pageCount", it) }
        wordCount?.let { put("wordCount", it) }
        put("extract", extract)
        put("createdAt", createdAt)
        completedAt?.let { put("completedAt", it) }
        transcribeStatus?.let { put("transcribeStatus", it) }
        put("transcribeProgress", transcribeProgress)
        transcribeFailReason?.let { put("transcribeFailReason", it) }
    }

    companion object {
        fun fromJson(json: JSONObject): NativeTask = NativeTask(
            id = json.getString("id"),
            source = json.getString("source"),
            title = json.getString("title"),
            status = json.getString("status"),
            stage = json.optStringOrNull("stage"),
            progress = json.optInt("progress", 0),
            failReason = json.optStringOrNull("failReason"),
            fileUrl = json.optStringOrNull("fileUrl"),
            fileName = json.optStringOrNull("fileName"),
            fileSize = if (json.has("fileSize") && !json.isNull("fileSize")) json.getLong("fileSize") else null,
            durationSec = if (json.has("durationSec") && !json.isNull("durationSec")) json.getInt("durationSec") else null,
            pageCount = if (json.has("pageCount") && !json.isNull("pageCount")) json.getInt("pageCount") else null,
            wordCount = if (json.has("wordCount") && !json.isNull("wordCount")) json.getInt("wordCount") else null,
            extract = json.optString("extract", "all"),
            createdAt = json.getString("createdAt"),
            completedAt = json.optStringOrNull("completedAt"),
            transcribeStatus = json.optStringOrNull("transcribeStatus"),
            transcribeProgress = json.optInt("transcribeProgress", 0),
            transcribeFailReason = json.optStringOrNull("transcribeFailReason"),
        )
    }
}

data class NativeMediaAsset(
    val id: String,
    val kind: String,
    val title: String,
    val quality: String,
    val size: Long,
    val durationSec: Int? = null,
    val ratio: Double? = null,
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("kind", kind)
        put("title", title)
        put("quality", quality)
        put("size", size)
        durationSec?.let { put("durationSec", it) }
        ratio?.let { put("ratio", it) }
    }

    companion object {
        fun fromJson(json: JSONObject): NativeMediaAsset = NativeMediaAsset(
            id = json.getString("id"),
            kind = json.getString("kind"),
            title = json.getString("title"),
            quality = json.getString("quality"),
            size = json.optLong("size", 0),
            durationSec = if (json.has("durationSec") && !json.isNull("durationSec")) json.getInt("durationSec") else null,
            ratio = if (json.has("ratio") && !json.isNull("ratio")) json.getDouble("ratio") else null,
        )
    }
}

data class NativeContentDetail(
    val description: String,
    val tags: List<String>,
    val assets: List<NativeMediaAsset>? = null,
    val imageCount: Int? = null,
    val notice: String? = null,
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("description", description)
        put("tags", JSONArray(tags))
        assets?.let { put("assets", JSONArray().apply { it.forEach { item -> put(item.toJson()) } }) }
        imageCount?.let { put("imageCount", it) }
        notice?.let { put("notice", it) }
    }

    companion object {
        fun fromJson(json: JSONObject): NativeContentDetail = NativeContentDetail(
            description = json.optString("description"),
            tags = json.optJSONArray("tags").strings(),
            assets = if (json.has("assets")) json.getJSONArray("assets").objects().map(NativeMediaAsset::fromJson) else null,
            imageCount = if (json.has("imageCount") && !json.isNull("imageCount")) json.getInt("imageCount") else null,
            notice = json.optStringOrNull("notice"),
        )
    }
}

data class NativeParagraph(
    val id: String,
    val text: String,
    val startMs: Long? = null,
    val endMs: Long? = null,
    val speaker: String? = null,
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("text", text)
        startMs?.let { put("startMs", it) }
        endMs?.let { put("endMs", it) }
        speaker?.let { put("speaker", it) }
    }
}

data class LocalTaskRecord(val task: NativeTask, val input: String, val detail: NativeContentDetail? = null) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("task", task.toJson())
        put("input", input)
        detail?.let { put("detail", it.toJson()) }
    }

    companion object {
        fun fromJson(json: JSONObject): LocalTaskRecord = LocalTaskRecord(
            task = NativeTask.fromJson(json.getJSONObject("task")),
            input = json.optString("input"),
            detail = json.optJSONObject("detail")?.let(NativeContentDetail::fromJson),
        )
    }
}

data class LocalTaskResult(
    val task: NativeTask,
    val paragraphs: List<NativeParagraph>,
    val detail: NativeContentDetail?,
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("task", task.toJson())
        put("paragraphs", JSONArray().apply { paragraphs.forEach { put(it.toJson()) } })
        detail?.let { put("detail", it.toJson()) }
    }
}

data class PagedTasks(
    val list: List<NativeTask>,
    val total: Int,
    val page: Int,
    val pageSize: Int,
    val hasMore: Boolean,
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("list", JSONArray().apply { list.forEach { put(it.toJson()) } })
        put("total", total)
        put("page", page)
        put("pageSize", pageSize)
        put("hasMore", hasMore)
    }
}

data class LocalStats(
    val taskCount: Int,
    val totalDurationSec: Long,
    val totalWords: Long,
    val platforms: Map<String, Int>,
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("taskCount", taskCount)
        put("totalDurationSec", totalDurationSec)
        put("totalWords", totalWords)
        put("platforms", JSONObject(platforms))
    }
}

internal fun nowIso(): String = Instant.now().toString()

internal fun JSONObject.optStringOrNull(key: String): String? =
    if (has(key) && !isNull(key)) optString(key).takeIf(String::isNotBlank) else null

internal fun JSONArray?.strings(): List<String> {
    if (this == null) return emptyList()
    return (0 until length()).mapNotNull { optString(it).takeIf(String::isNotBlank) }
}

internal fun JSONArray?.objects(): List<JSONObject> {
    if (this == null) return emptyList()
    return (0 until length()).mapNotNull { optJSONObject(it) }
}
