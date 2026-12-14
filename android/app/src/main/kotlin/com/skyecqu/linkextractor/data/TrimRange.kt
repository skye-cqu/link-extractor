package com.skyecqu.linkextractor.data

/** 毫秒级内部状态，交互时统一量化到 100ms */
data class TrimRange(val startMs: Int, val endMs: Int) {
    init {
        require(endMs > startMs) { "片段终点必须大于起点" }
    }

    fun moveStart(value: Int): TrimRange {
        val maxStart = (endMs - MIN_DURATION_MS).coerceAtLeast(0)
        val start = quantize(value).coerceIn(0, maxStart)
        return TrimRange(start, endMs)
    }

    fun moveEnd(value: Int): TrimRange {
        val minEnd = (startMs + MIN_DURATION_MS).coerceAtMost(endMs)
        val end = quantize(value).coerceIn(minEnd, endMs.coerceAtLeast(startMs + 1))
        return TrimRange(startMs, end)
    }

    companion object {
        const val MIN_DURATION_MS = 100

        fun quantize(value: Int): Int = Math.round(value / 100.0).toInt() * 100
    }
}
