package com.skyecqu.linkextractor.data

import android.content.Context
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf

object TranscriptionScheduler {
    private const val UNIQUE_NAME = "link_transcribe_serial"

    fun enqueue(context: Context, taskId: String, assetId: String) {
        val request = OneTimeWorkRequestBuilder<TranscriptionWorker>()
            .setInputData(
                workDataOf(
                    TranscriptionWorker.KEY_TASK_ID to taskId,
                    TranscriptionWorker.KEY_ASSET_ID to assetId,
                )
            )
            .setConstraints(
                Constraints.Builder()
                    .setRequiredNetworkType(NetworkType.CONNECTED)
                    .build()
            )
            .addTag(taskId)
            .build()
        WorkManager.getInstance(context.applicationContext)
            .beginUniqueWork(UNIQUE_NAME, ExistingWorkPolicy.APPEND_OR_REPLACE, request)
            .enqueue()
    }

    fun cancel(context: Context, taskId: String) {
        WorkManager.getInstance(context.applicationContext).cancelAllWorkByTag(taskId)
    }
}
