package com.skyecqu.linkextractor.data

import java.util.concurrent.locks.ReentrantLock

/** 解析、下载、音轨转换和转写共用进程内串行门，避免平台请求并发 */
object SerialTaskGate {
    @PublishedApi
    internal val lock = ReentrantLock(true)

    inline fun <T> withLock(block: () -> T): T {
        lock.lock()
        try {
            return block()
        } finally {
            lock.unlock()
        }
    }
}
