package com.skyecqu.linkextractor

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.skyecqu.linkextractor.data.AudioExtractionProcessor
import com.skyecqu.linkextractor.data.DocumentExportProcessor
import com.skyecqu.linkextractor.data.MediaSaveProcessor
import com.skyecqu.linkextractor.data.ModelConfigStore
import com.skyecqu.linkextractor.data.TaskRepository
import com.skyecqu.linkextractor.data.TaskScheduler
import com.skyecqu.linkextractor.data.TranscriptionScheduler
import com.skyecqu.linkextractor.data.toJson
import com.skyecqu.linkextractor.media.ImagePreviewActivity
import com.skyecqu.linkextractor.media.MediaPreviewActivity
import com.skyecqu.linkextractor.resolver.LinkResolver
import com.skyecqu.linkextractor.resolver.toJsonObject
import org.json.JSONObject
import java.util.concurrent.Executors

@CapacitorPlugin(
    name = "LinkExtractor",
    permissions = [
        Permission(alias = "notifications", strings = [Manifest.permission.POST_NOTIFICATIONS]),
    ],
)
class LinkExtractorPlugin : Plugin() {
    private val executor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val repository: TaskRepository
        get() = TaskRepository.getInstance(context)
    private var pendingTranscriptionCall: PluginCall? = null
    private var pendingTranscriptionAssetId: String? = null

    @PluginMethod
    fun echo(call: PluginCall) {
        val value = call.getString("value") ?: ""
        val result = JSObject()
        result.put("value", value)
        call.resolve(result)
    }

    /** 保留一次性解析入口，供调试和兼容旧调用；页面任务走 createLinkTask */
    @PluginMethod
    fun resolveLink(call: PluginCall) {
        val input = call.getString("input")?.trim().orEmpty()
        if (input.isBlank()) {
            call.reject("请先粘贴分享链接")
            return
        }
        execute(call) {
            val work = LinkResolver().resolve(input).toJsonObject()
            JSObject().put("work", work)
        }
    }

    @PluginMethod
    fun createLinkTask(call: PluginCall) {
        val input = call.getString("input")?.trim().orEmpty()
        if (input.isBlank()) {
            call.reject("请先粘贴分享链接")
            return
        }
        execute(call) {
            val record = repository.createLinkTask(input)
            TaskScheduler.enqueue(context, record.task.id)
            JSObject().put("task", record.task.toJson())
        }
    }

    @PluginMethod
    fun getTask(call: PluginCall) {
        val id = call.getString("id")?.trim().orEmpty()
        if (id.isBlank()) {
            call.reject("缺少任务编号", "TASK_NOT_FOUND")
            return
        }
        execute(call) {
            val record = repository.getTask(id)
            if (record == null) throw IllegalArgumentException("任务不存在")
            JSObject().put("task", record.task.toJson())
        }
    }

    @PluginMethod
    fun listTasks(call: PluginCall) {
        val page = call.getInt("page") ?: 1
        val pageSize = call.getInt("pageSize") ?: 20
        val status = call.getString("status")
        execute(call) {
            repository.listTasks(status, page, pageSize).toJson()
        }
    }

    @PluginMethod
    fun cancelTask(call: PluginCall) {
        val id = call.getString("id")?.trim().orEmpty()
        if (id.isBlank()) {
            call.reject("缺少任务编号", "TASK_NOT_FOUND")
            return
        }
        execute(call) {
            TaskScheduler.cancel(context, id)
            val task = repository.cancelTask(id) ?: throw IllegalArgumentException("任务不存在")
            JSObject().put("task", task.toJson())
        }
    }

    @PluginMethod
    fun retryTask(call: PluginCall) {
        val id = call.getString("id")?.trim().orEmpty()
        if (id.isBlank()) {
            call.reject("缺少任务编号", "TASK_NOT_FOUND")
            return
        }
        execute(call) {
            val current = repository.getTask(id) ?: throw IllegalArgumentException("任务不存在")
            if (current.task.status !in setOf("failed", "canceled")) {
                throw IllegalArgumentException("只有失败或已取消的任务可以重试")
            }
            val task = repository.retryTask(id) ?: throw IllegalArgumentException("任务不存在")
            TaskScheduler.enqueue(context, id)
            JSObject().put("task", task.toJson())
        }
    }

    @PluginMethod
    fun deleteTask(call: PluginCall) {
        val id = call.getString("id")?.trim().orEmpty()
        if (id.isBlank()) {
            call.reject("缺少任务编号", "TASK_NOT_FOUND")
            return
        }
        execute(call) {
            if (repository.getTask(id) == null) throw IllegalArgumentException("任务不存在")
            TaskScheduler.cancel(context, id)
            repository.deleteTask(id)
            JSObject()
        }
    }

    @PluginMethod
    fun deleteTasks(call: PluginCall) {
        val ids = call.getArray("ids")?.let { array ->
            (0 until array.length()).mapNotNull { array.optString(it).takeIf(String::isNotBlank) }
        }.orEmpty()
        if (ids.isEmpty()) {
            call.reject("请选择要删除的记录")
            return
        }
        execute(call) {
            ids.forEach { id -> TaskScheduler.cancel(context, id) }
            repository.deleteTasks(ids)
            JSObject()
        }
    }

    @PluginMethod
    fun getTaskResult(call: PluginCall) {
        val id = call.getString("id")?.trim().orEmpty()
        if (id.isBlank()) {
            call.reject("缺少任务编号", "TASK_NOT_FOUND")
            return
        }
        execute(call) {
            val result = repository.getTaskResult(id) ?: throw IllegalArgumentException("任务尚未完成或不存在")
            result.toJson()
        }
    }

    @PluginMethod
    fun saveMedia(call: PluginCall) {
        val taskId = call.getString("taskId")?.trim().orEmpty()
        if (taskId.isBlank()) {
            call.reject("缺少任务编号", "TASK_NOT_FOUND")
            return
        }
        val assetIds = call.getArray("assetIds")?.let { array ->
            (0 until array.length()).mapNotNull { array.optString(it).takeIf(String::isNotBlank) }
        }.orEmpty()
        val imageIndexes = call.getArray("imageIndexes")?.let { array ->
            (0 until array.length()).map { array.getInt(it) }
        }.orEmpty()
        execute(call) {
            MediaSaveProcessor(context, repository).save(taskId, assetIds, imageIndexes).toJson()
        }
    }

    @PluginMethod
    fun openMediaPreview(call: PluginCall) {
        openMedia(call, MediaPreviewActivity.MODE_PREVIEW)
    }

    @PluginMethod
    fun openMediaClip(call: PluginCall) {
        openMedia(call, MediaPreviewActivity.MODE_CLIP)
    }

    @PluginMethod
    fun extractAudio(call: PluginCall) {
        val taskId = call.getString("taskId")?.trim().orEmpty()
        val assetId = call.getString("assetId")?.trim().orEmpty()
        if (taskId.isBlank() || assetId.isBlank()) {
            call.reject("缺少任务或资源编号", "MEDIA_NOT_FOUND")
            return
        }
        execute(call) {
            AudioExtractionProcessor(context, repository).extract(taskId, assetId).toJson()
        }
    }

    @PluginMethod
    fun startTranscription(call: PluginCall) {
        val taskId = call.getString("taskId")?.trim().orEmpty()
        val assetId = call.getString("assetId")?.trim().orEmpty()
        if (taskId.isBlank() || assetId.isBlank()) {
            call.reject("缺少任务或资源编号", "MEDIA_NOT_FOUND")
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            pendingTranscriptionCall = call
            pendingTranscriptionAssetId = assetId
            requestPermissionForAlias("notifications", call, "notificationsCallback")
            return
        }
        scheduleTranscription(call, taskId, assetId)
    }

    @PermissionCallback
    fun notificationsCallback(call: PluginCall) {
        val pending = pendingTranscriptionCall ?: return
        val assetId = pendingTranscriptionAssetId.orEmpty()
        val taskId = pending.getString("taskId").orEmpty()
        pendingTranscriptionCall = null
        pendingTranscriptionAssetId = null
        if (taskId.isBlank() || assetId.isBlank()) {
            pending.reject("缺少任务或资源编号", "MEDIA_NOT_FOUND")
            return
        }
        scheduleTranscription(pending, taskId, assetId)
    }

    private fun scheduleTranscription(call: PluginCall, taskId: String, assetId: String) {
        execute(call) {
            val config = ModelConfigStore(context).load()
                ?: throw IllegalArgumentException("请先在设置中配置模型 API")
            if (config.optString("baseUrl").isBlank() || config.optString("transcribeModel").isBlank()) {
                throw IllegalArgumentException("请先填写模型接口地址和语音转写模型")
            }
            val current = repository.getTask(taskId) ?: throw IllegalArgumentException("任务不存在")
            if (current.task.transcribeStatus != "processing") {
                repository.beginTranscription(taskId)
                TranscriptionScheduler.enqueue(context, taskId, assetId)
            }
            JSObject().put("task", repository.getTask(taskId)!!.task.toJson())
        }
    }

    @PluginMethod
    fun openImagePreview(call: PluginCall) {
        val taskId = call.getString("taskId")?.trim().orEmpty()
        if (taskId.isBlank()) {
            call.reject("缺少任务编号", "TASK_NOT_FOUND")
            return
        }
        val imageIndexes = call.getArray("imageIndexes")?.let { array ->
            (0 until array.length()).map { array.getInt(it) }.toIntArray()
        } ?: intArrayOf()
        mainHandler.post {
            try {
                val intent = Intent(activity, ImagePreviewActivity::class.java)
                    .putExtra(ImagePreviewActivity.EXTRA_TASK_ID, taskId)
                    .putExtra(ImagePreviewActivity.EXTRA_IMAGE_INDEXES, imageIndexes)
                activity.startActivity(intent)
                call.resolve(JSObject().put("opened", true))
            } catch (error: Exception) {
                call.reject(error.message ?: "无法打开图片预览", "IMAGE_OPEN_FAILED")
            }
        }
    }

    @PluginMethod
    fun exportDocument(call: PluginCall) {
        val id = call.getString("id")?.trim().orEmpty()
        val format = call.getString("format")?.trim().orEmpty()
        if (id.isBlank() || format.isBlank()) {
            call.reject("缺少任务编号或导出格式", "EXPORT_FAILED")
            return
        }
        execute(call) {
            DocumentExportProcessor(context, repository).export(id, format).toJson()
        }
    }

    @PluginMethod
    fun getModelApiConfig(call: PluginCall) {
        execute(call) { publicModelConfig(ModelConfigStore(context).load()) }
    }

    @PluginMethod
    fun saveModelApiConfig(call: PluginCall) {
        execute(call) {
            val store = ModelConfigStore(context)
            val existing = store.load()
            val baseUrl = call.getString("baseUrl")?.trim()?.trimEnd('/').orEmpty()
            if (!Regex("^https?://", RegexOption.IGNORE_CASE).containsMatchIn(baseUrl)) {
                throw IllegalArgumentException("请输入以 http:// 或 https:// 开头的接口地址")
            }
            val transcribeModel = call.getString("transcribeModel")?.trim().orEmpty()
            if (transcribeModel.isBlank()) throw IllegalArgumentException("请输入语音转写模型")
            val apiKey = call.getString("apiKey")?.trim().orEmpty()
            val config = JSONObject().apply {
                put("provider", call.getString("provider") ?: existing?.optString("provider").orEmpty().ifBlank { "custom" })
                put("baseUrl", baseUrl)
                put("apiKey", apiKey.ifBlank { existing?.optString("apiKey").orEmpty() })
                put("transcribeModel", transcribeModel)
                put("visionModel", call.getString("visionModel")?.trim().orEmpty())
                put("textModel", call.getString("textModel")?.trim().orEmpty())
            }
            store.save(config)
            publicModelConfig(config)
        }
    }

    @PluginMethod
    fun getLocalStats(call: PluginCall) {
        execute(call) { repository.getStats().toJson() }
    }

    private fun openMedia(call: PluginCall, mode: String) {
        val taskId = call.getString("taskId")?.trim().orEmpty()
        val assetId = call.getString("assetId")?.trim().orEmpty()
        if (taskId.isBlank() || assetId.isBlank()) {
            call.reject("缺少任务或资源编号", "MEDIA_NOT_FOUND")
            return
        }
        mainHandler.post {
            try {
                val intent = Intent(activity, MediaPreviewActivity::class.java)
                    .putExtra(MediaPreviewActivity.EXTRA_TASK_ID, taskId)
                    .putExtra(MediaPreviewActivity.EXTRA_ASSET_ID, assetId)
                    .putExtra(MediaPreviewActivity.EXTRA_MODE, mode)
                activity.startActivity(intent)
                call.resolve(JSObject().put("opened", true))
            } catch (error: Exception) {
                call.reject(error.message ?: "无法打开媒体页面", "MEDIA_OPEN_FAILED")
            }
        }
    }

    private fun publicModelConfig(config: JSONObject?): JSONObject {
        val value = config ?: JSONObject()
        return JSONObject().apply {
            put("provider", value.optString("provider", "custom"))
            put("baseUrl", value.optString("baseUrl"))
            put("transcribeModel", value.optString("transcribeModel"))
            put("visionModel", value.optString("visionModel"))
            put("textModel", value.optString("textModel"))
            put("hasApiKey", value.optString("apiKey").isNotBlank())
        }
    }

    private fun execute(call: PluginCall, block: () -> JSONObject) {
        executor.execute {
            try {
                val result = block()
                val payload = if (result is JSObject) result else JSObject(result.toString())
                mainHandler.post { call.resolve(payload) }
            } catch (error: Exception) {
                val message = error.message ?: "操作失败，请稍后重试"
                mainHandler.post { call.reject(message, "TASK_FAILED") }
            }
        }
    }

    override fun handleOnDestroy() {
        pendingTranscriptionCall = null
        pendingTranscriptionAssetId = null
        executor.shutdownNow()
        super.handleOnDestroy()
    }
}
