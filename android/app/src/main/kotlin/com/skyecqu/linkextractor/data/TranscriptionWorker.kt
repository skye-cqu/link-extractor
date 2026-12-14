package com.skyecqu.linkextractor.data

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.work.CoroutineWorker
import androidx.work.ForegroundInfo
import androidx.work.WorkerParameters
import com.skyecqu.linkextractor.R
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** 长转写使用前台通知，进程被回收后可由 WorkManager 恢复 */
class TranscriptionWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        val taskId = inputData.getString(KEY_TASK_ID) ?: return Result.failure()
        val assetId = inputData.getString(KEY_ASSET_ID) ?: return Result.failure()
        return try {
            setForegroundAsync(foregroundInfo(taskId))
            withContext(Dispatchers.IO) {
                TranscriptionProcessor(
                    context = applicationContext,
                    repository = TaskRepository.getInstance(applicationContext),
                ).process(taskId, assetId)
            }
            Result.success()
        } catch (_: Exception) {
            Result.failure()
        }
    }

    private fun foregroundInfo(taskId: String): ForegroundInfo {
        val manager = applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "语音转写",
                NotificationManager.IMPORTANCE_LOW,
            ).apply {
                description = "显示正在后台执行的语音转写任务"
                setShowBadge(false)
            }
            manager.createNotificationChannel(channel)
        }
        val notification = NotificationCompat.Builder(applicationContext, CHANNEL_ID)
            .setContentTitle("正在转写文字")
            .setContentText("可以离开页面，任务会在后台继续")
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setProgress(0, 0, true)
            .build()
        return ForegroundInfo(taskId.hashCode(), notification, FOREGROUND_SERVICE_TYPE_DATA_SYNC)
    }

    companion object {
        const val KEY_TASK_ID = "task_id"
        const val KEY_ASSET_ID = "asset_id"
        const val CHANNEL_ID = "transcription"
        const val FOREGROUND_SERVICE_TYPE_DATA_SYNC = android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
    }
}
