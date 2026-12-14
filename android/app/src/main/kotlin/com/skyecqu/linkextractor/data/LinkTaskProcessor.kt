package com.skyecqu.linkextractor.data

import com.skyecqu.linkextractor.resolver.ResolvedWork

/** 一个链接任务的解析步骤；可注入解析器，便于验证取消和失败边界 */
class LinkTaskProcessor(
    private val repository: TaskRepository,
    private val resolver: (String) -> ResolvedWork,
) {
    fun process(taskId: String): Boolean = SerialTaskGate.withLock {
        val record = repository.getTask(taskId) ?: return false
        if (record.task.status == "completed" || record.task.status == "canceled") return true

        repository.updateProgress(taskId, 20, "resolve")
        return try {
            val work = resolver(record.input)
            val latest = repository.getTask(taskId) ?: return false
            if (latest.task.status == "canceled") {
                true
            } else {
                repository.completeWithWork(taskId, work)
                true
            }
        } catch (error: Exception) {
            val latest = repository.getTask(taskId)
            if (latest?.task?.status != "canceled") {
                repository.failTask(taskId, error.message ?: "链接解析失败，请稍后重试")
            }
            false
        }
    }
}
