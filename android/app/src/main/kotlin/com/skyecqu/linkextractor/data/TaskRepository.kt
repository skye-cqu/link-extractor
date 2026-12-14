package com.skyecqu.linkextractor.data

import androidx.sqlite.db.SupportSQLiteDatabase
import androidx.sqlite.db.SupportSQLiteOpenHelper
import com.skyecqu.linkextractor.resolver.Platform
import com.skyecqu.linkextractor.resolver.ResolvedWork
import java.util.UUID

class TaskRepository(private val helper: SupportSQLiteOpenHelper) {
    private val db: SupportSQLiteDatabase
        get() = helper.writableDatabase

    fun createLinkTask(input: String): LocalTaskRecord {
        val now = System.currentTimeMillis()
        val task = NativeTask(
            id = UUID.randomUUID().toString(),
            source = "link_video",
            title = "正在识别链接",
            status = "processing",
            stage = "resolve",
            progress = 0,
            fileUrl = input,
            extract = "all",
            createdAt = nowIso(),
        )
        val record = LocalTaskRecord(task, input)
        db.insert(
            "tasks",
            android.database.sqlite.SQLiteDatabase.CONFLICT_REPLACE,
            android.content.ContentValues().apply {
                put("id", task.id)
                put("status", task.status)
                put("created_at", now)
                put("updated_at", now)
                put("json", record.toJson().toString())
            }
        )
        return record
    }

    fun completeWithWork(id: String, work: ResolvedWork) {
        val record = getTask(id) ?: throw IllegalArgumentException("任务不存在")
        val now = System.currentTimeMillis()
        val source = sourceOf(work)
        val durationSec = work.durationMs?.let { (it / 1000).toInt().takeIf { value -> value > 0 } }
        val assets = work.assets.map { asset ->
            NativeMediaAsset(
                id = asset.id,
                kind = asset.kind,
                title = asset.title,
                quality = asset.quality,
                size = asset.size ?: 0,
                durationSec = asset.durationMs?.let { (it / 1000).toInt() },
                ratio = asset.width?.takeIf { it > 0 }?.let { width -> asset.height?.let { width.toDouble() / it } },
            )
        }
        val paragraphs = if (source == "link_article") {
            work.description.split(Regex("""\n\s*\n|\n"""))
                .map(String::trim)
                .filter(String::isNotBlank)
                .mapIndexed { index, text -> NativeParagraph("$id-p$index", text) }
        } else emptyList()
        val detail = NativeContentDetail(
            description = work.description,
            tags = work.tags,
            assets = assets.takeIf { it.isNotEmpty() },
            imageCount = work.images.size.takeIf { it > 0 },
            notice = work.notice,
        )
        val task = record.task.copy(
            source = source,
            title = work.title,
            status = "completed",
            stage = null,
            progress = 100,
            failReason = null,
            fileName = work.title,
            fileSize = work.assets.firstOrNull()?.size,
            durationSec = durationSec,
            pageCount = work.images.size.takeIf { it > 0 },
            wordCount = if (source == "link_article") work.description.count { !it.isWhitespace() } else 0,
            completedAt = nowIso(),
        )
        val updated = LocalTaskRecord(task, record.input, detail)
        db.beginTransaction()
        try {
            db.execSQL("DELETE FROM transcript_segments WHERE task_id = ?", arrayOf(id))
            paragraphs.forEachIndexed { index, paragraph ->
                db.execSQL(
                    "INSERT INTO transcript_segments(task_id, segment_index, start_ms, end_ms, speaker, text) VALUES(?, ?, ?, ?, ?, ?)",
                    arrayOf<Any?>(
                        id,
                        index,
                        paragraph.startMs,
                        paragraph.endMs,
                        paragraph.speaker,
                        paragraph.text,
                    )
                )
            }
            updateRow(id, task.status, now, updated)
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun beginTranscription(id: String) {
        val record = getTask(id) ?: throw IllegalArgumentException("任务不存在")
        if (record.task.status != "completed") throw IllegalArgumentException("只有已完成识别的作品可以转写")
        val task = record.task.copy(
            transcribeStatus = "processing",
            transcribeProgress = 0,
            transcribeFailReason = null,
        )
        updateRow(id, task.status, System.currentTimeMillis(), LocalTaskRecord(task, record.input, record.detail))
    }

    fun updateTranscriptionProgress(id: String, progress: Int) {
        val record = getTask(id) ?: return
        if (record.task.transcribeStatus != "processing") return
        val task = record.task.copy(transcribeProgress = progress.coerceIn(0, 100))
        updateRow(id, task.status, System.currentTimeMillis(), LocalTaskRecord(task, record.input, record.detail))
    }

    fun completeTranscription(id: String, paragraphs: List<NativeParagraph>) {
        val record = getTask(id) ?: throw IllegalArgumentException("任务不存在")
        val task = record.task.copy(
            wordCount = paragraphs.sumOf { paragraph -> paragraph.text.count { !it.isWhitespace() } },
            transcribeStatus = "completed",
            transcribeProgress = 100,
            transcribeFailReason = null,
        )
        val updated = LocalTaskRecord(task, record.input, record.detail)
        db.beginTransaction()
        try {
            db.execSQL("DELETE FROM transcript_segments WHERE task_id = ?", arrayOf(id))
            paragraphs.forEachIndexed { index, paragraph ->
                db.execSQL(
                    "INSERT INTO transcript_segments(task_id, segment_index, start_ms, end_ms, speaker, text) VALUES(?, ?, ?, ?, ?, ?)",
                    arrayOf<Any?>(id, index, paragraph.startMs, paragraph.endMs, paragraph.speaker, paragraph.text),
                )
            }
            updateRow(id, task.status, System.currentTimeMillis(), updated)
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun failTranscription(id: String, message: String) {
        val record = getTask(id) ?: return
        val task = record.task.copy(
            transcribeStatus = "failed",
            transcribeFailReason = message,
        )
        updateRow(id, task.status, System.currentTimeMillis(), LocalTaskRecord(task, record.input, record.detail))
    }

    fun updateProgress(id: String, progress: Int, stage: String? = null) {
        val record = getTask(id) ?: return
        if (record.task.status !in setOf("pending", "uploading", "processing")) return
        val task = record.task.copy(
            status = "processing",
            stage = stage,
            progress = progress.coerceIn(0, 100),
        )
        updateRow(id, task.status, System.currentTimeMillis(), LocalTaskRecord(task, record.input, record.detail))
    }

    fun failTask(id: String, message: String) {
        val record = getTask(id) ?: return
        val task = record.task.copy(
            status = "failed",
            stage = null,
            failReason = message,
        )
        updateRow(id, task.status, System.currentTimeMillis(), LocalTaskRecord(task, record.input, record.detail))
    }

    fun cancelTask(id: String): NativeTask? {
        val record = getTask(id) ?: return null
        if (record.task.status !in setOf("pending", "uploading", "processing")) return record.task
        val task = record.task.copy(status = "canceled", stage = null)
        updateRow(id, task.status, System.currentTimeMillis(), LocalTaskRecord(task, record.input, record.detail))
        return task
    }

    fun retryTask(id: String): NativeTask? {
        val record = getTask(id) ?: return null
        if (record.task.status !in setOf("failed", "canceled")) return record.task
        val task = record.task.copy(
            status = "processing",
            stage = "resolve",
            progress = 0,
            failReason = null,
            completedAt = null,
        )
        updateRow(id, task.status, System.currentTimeMillis(), LocalTaskRecord(task, record.input, record.detail))
        return task
    }

    fun getTask(id: String): LocalTaskRecord? {
        db.query("SELECT json FROM tasks WHERE id = ?", arrayOf(id)).use { cursor ->
            return if (cursor.moveToFirst()) LocalTaskRecord.fromJson(org.json.JSONObject(cursor.getString(0))) else null
        }
    }

    fun getTaskResult(id: String): LocalTaskResult? {
        val record = getTask(id) ?: return null
        if (record.task.status != "completed") return null
        val paragraphs = mutableListOf<NativeParagraph>()
        db.query(
            "SELECT segment_index, start_ms, end_ms, speaker, text FROM transcript_segments WHERE task_id = ? ORDER BY segment_index",
            arrayOf(id)
        ).use { cursor ->
            while (cursor.moveToNext()) {
                paragraphs += NativeParagraph(
                    id = "$id-p${cursor.getInt(0)}",
                    text = cursor.getString(4),
                    startMs = if (cursor.isNull(1)) null else cursor.getLong(1),
                    endMs = if (cursor.isNull(2)) null else cursor.getLong(2),
                    speaker = if (cursor.isNull(3)) null else cursor.getString(3),
                )
            }
        }
        return LocalTaskResult(record.task, paragraphs, record.detail)
    }

    fun listTasks(status: String? = null, page: Int = 1, pageSize: Int = 20): PagedTasks {
        val safePage = page.coerceAtLeast(1)
        val safeSize = pageSize.coerceIn(1, 100)
        val where: String?
        val args: List<String>
        when (status) {
            "processing" -> {
                where = "status IN ('pending', 'uploading', 'processing')"
                args = emptyList()
            }
            null -> {
                where = null
                args = emptyList()
            }
            else -> {
                where = "status = ?"
                args = listOf(status)
            }
        }
        val selection = where?.let { " WHERE $it" }.orEmpty()
        val bindArgs = args.toTypedArray()
        db.query("SELECT COUNT(*) FROM tasks$selection", bindArgs).use { cursor ->
            cursor.moveToFirst()
            val total = cursor.getInt(0)
            val list = mutableListOf<NativeTask>()
            db.query(
                "SELECT json FROM tasks$selection ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?",
                bindArgs + arrayOf(safeSize.toString(), ((safePage - 1) * safeSize).toString())
            ).use { cursor ->
                while (cursor.moveToNext()) {
                    list += LocalTaskRecord.fromJson(org.json.JSONObject(cursor.getString(0))).task
                }
            }
            val start = (safePage - 1) * safeSize
            return PagedTasks(list, total, safePage, safeSize, start + safeSize < total)
        }
    }

    fun deleteTask(id: String) {
        db.beginTransaction()
        try {
            db.execSQL("DELETE FROM transcript_segments WHERE task_id = ?", arrayOf(id))
            db.execSQL("DELETE FROM tasks WHERE id = ?", arrayOf(id))
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun deleteTasks(ids: List<String>) {
        if (ids.isEmpty()) return
        db.beginTransaction()
        try {
            ids.forEach { id ->
                db.execSQL("DELETE FROM transcript_segments WHERE task_id = ?", arrayOf(id))
                db.execSQL("DELETE FROM tasks WHERE id = ?", arrayOf(id))
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun getStats(): LocalStats {
        var count = 0
        var duration = 0L
        var words = 0L
        val platforms = mutableMapOf<String, LocalPlatformCount>()
        db.query("SELECT json FROM tasks WHERE status = 'completed'").use { cursor ->
            while (cursor.moveToNext()) {
                val task = LocalTaskRecord.fromJson(org.json.JSONObject(cursor.getString(0))).task
                count++
                duration += task.durationSec ?: 0
                words += task.wordCount ?: 0
            }
        }
        db.query("SELECT json FROM tasks WHERE status = 'completed'").use { cursor ->
            while (cursor.moveToNext()) {
                val record = LocalTaskRecord.fromJson(org.json.JSONObject(cursor.getString(0)))
                val platform = platformOf(record.task.fileUrl.orEmpty())
                platforms[platform] = (platforms[platform] ?: LocalPlatformCount()) + 1
            }
        }
        return LocalStats(count, duration, words, platforms.mapValues { it.value.count })
    }

    fun close() {
        helper.close()
    }

    private fun updateRow(id: String, status: String, updatedAt: Long, record: LocalTaskRecord) {
        db.execSQL(
            "UPDATE tasks SET status = ?, updated_at = ?, json = ? WHERE id = ?",
            arrayOf<Any?>(status, updatedAt, record.toJson().toString(), id)
        )
    }

    private fun sourceOf(work: ResolvedWork): String = when {
        work.platform == Platform.WECHAT.label -> "link_article"
        work.images.isNotEmpty() -> "link_gallery"
        work.assets.any { it.kind == "video" } -> "link_video"
        work.assets.any { it.kind == "audio" } -> "link_audio"
        work.platform in setOf(Platform.NETEASE.label, Platform.QISHUI.label, Platform.XIAOYUZHOU.label, Platform.XIMALAYA.label) -> "link_audio"
        else -> "link_article"
    }

    private fun platformOf(input: String): String = runCatching {
        com.skyecqu.linkextractor.resolver.LinkInput.fromText(input).platform.label
    }.getOrDefault("其他平台")

    private data class LocalPlatformCount(val count: Int = 0) {
        operator fun plus(delta: Int): LocalPlatformCount = LocalPlatformCount(count + delta)
    }

    companion object {
        @Volatile
        private var instance: TaskRepository? = null

        fun getInstance(context: android.content.Context): TaskRepository =
            instance ?: synchronized(this) {
                instance ?: TaskRepository(TaskDatabase.create(context.applicationContext)).also { instance = it }
            }
    }
}
