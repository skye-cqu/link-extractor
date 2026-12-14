package com.skyecqu.linkextractor.data

import org.junit.Assert.assertEquals
import org.junit.Test

class TrimRangeTest {
    @Test
    fun `边界按一百毫秒量化且不交叉`() {
        val range = TrimRange(0, 10_000)
            .moveStart(1_234)
            .moveEnd(8_765)

        assertEquals(1_200, range.startMs)
        assertEquals(8_800, range.endMs)
    }

    @Test
    fun `最短片段为一百毫秒`() {
        val range = TrimRange(2_000, 5_000)

        assertEquals(4_900, range.moveStart(5_000).startMs)
        assertEquals(5_000, range.moveStart(5_000).endMs)
        assertEquals(2_100, range.moveEnd(2_000).endMs)
        assertEquals(2_000, range.moveEnd(2_000).startMs)
    }

    @Test
    fun `边界不会超出总时长`() {
        val range = TrimRange(0, 10_000)

        assertEquals(0, range.moveStart(-500).startMs)
        assertEquals(10_000, range.moveEnd(20_000).endMs)
    }
}
