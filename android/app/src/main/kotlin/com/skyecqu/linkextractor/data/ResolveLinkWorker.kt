package com.skyecqu.linkextractor.data

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.skyecqu.linkextractor.resolver.LinkResolver

/** WorkManager 只负责持久化调度，解析逻辑由可测试的 LinkTaskProcessor 承担 */
class ResolveLinkWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        val taskId = inputData.getString(KEY_TASK_ID) ?: return Result.failure()
        val repository = TaskRepository.getInstance(applicationContext)
        val processor = LinkTaskProcessor(repository, LinkResolver()::resolve)
        return if (processor.process(taskId)) Result.success() else Result.failure()
    }

    companion object {
        const val KEY_TASK_ID = "task_id"
    }
}
