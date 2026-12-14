package com.skyecqu.linkextractor.data

import android.content.Context
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf

object TaskScheduler {
    private const val UNIQUE_NAME = "link_resolve_serial"

    /** 所有链接解析进入同一条串行链；一次只执行一个任务 */
    fun enqueue(context: Context, taskId: String) {
        val request = OneTimeWorkRequestBuilder<ResolveLinkWorker>()
            .setInputData(workDataOf(ResolveLinkWorker.KEY_TASK_ID to taskId))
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
