package com.skyecqu.linkextractor.media

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.util.AttributeSet
import android.view.MotionEvent
import android.view.View
import com.skyecqu.linkextractor.data.TrimRange
import kotlin.math.abs
import kotlin.math.roundToInt

/** 可拖动左右边界的裁剪时间轴；点击空白区域跳转预览位置 */
class TrimTimelineView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {
    private val density = resources.displayMetrics.density
    private val track = RectF()
    private val selected = RectF()
    private val backgroundPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFFD9DBE4.toInt() }
    private val dimPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x99000000.toInt() }
    private val rangePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0x225F60EE
        style = Paint.Style.FILL
    }
    private val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xFF5F60EE.toInt()
        style = Paint.Style.STROKE
        strokeWidth = 2 * density
    }
    private val handlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFF5F60EE.toInt() }
    private val linePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0x66FFFFFF
        style = Paint.Style.STROKE
        strokeWidth = 1 * density
    }
    private val playheadPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xFFFFFFFF.toInt()
        style = Paint.Style.STROKE
        strokeWidth = 2 * density
    }

    private var durationMs = 1
    private var range = TrimRange(0, 1)
    private var positionMs = 0
    private var dragging: String? = null

    var onRangeChanged: ((TrimRange) -> Unit)? = null
    var onSeek: ((Int) -> Unit)? = null

    init {
        contentDescription = "视频裁剪时间轴，可拖动左右边界"
        isClickable = true
    }

    fun setDuration(value: Int) {
        durationMs = value.coerceAtLeast(1)
        range = TrimRange(0, durationMs)
        positionMs = 0
        invalidate()
    }

    fun setRange(value: TrimRange) {
        range = value
        invalidate()
    }

    fun setPosition(value: Int) {
        positionMs = value.coerceIn(0, durationMs)
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val left = 12 * density
        val right = width - left
        val top = 8 * density
        val bottom = height - top
        track.set(left, top, right, bottom)
        canvas.drawRoundRect(track, 8 * density, 8 * density, backgroundPaint)

        canvas.save()
        canvas.clipRect(track)
        for (index in 1 until 10) {
            val x = left + (right - left) * index / 10f
            canvas.drawLine(x, top, x, bottom, linePaint)
        }
        val startX = left + (right - left) * range.startMs / durationMs
        val endX = left + (right - left) * range.endMs / durationMs
        selected.set(startX, top, endX, bottom)
        canvas.drawRect(left, top, startX, bottom, dimPaint)
        canvas.drawRect(endX, top, right, bottom, dimPaint)
        canvas.drawRect(selected, rangePaint)
        canvas.drawRect(selected, borderPaint)
        val handleWidth = 10 * density
        canvas.drawRoundRect(
            RectF(startX - handleWidth / 2, top, startX + handleWidth / 2, bottom),
            4 * density,
            4 * density,
            handlePaint,
        )
        canvas.drawRoundRect(
            RectF(endX - handleWidth / 2, top, endX + handleWidth / 2, bottom),
            4 * density,
            4 * density,
            handlePaint,
        )
        val playheadX = left + (right - left) * positionMs / durationMs
        canvas.drawLine(playheadX, top, playheadX, bottom, playheadPaint)
        canvas.restore()
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                val x = event.x
                val startX = track.left + track.width() * range.startMs / durationMs
                val endX = track.left + track.width() * range.endMs / durationMs
                dragging = when {
                    abs(x - startX) <= 28 * density -> "start"
                    abs(x - endX) <= 28 * density -> "end"
                    else -> null
                }
                parent?.requestDisallowInterceptTouchEvent(true)
                if (dragging == null) seekFromX(x)
                return true
            }
            MotionEvent.ACTION_MOVE -> {
                if (dragging != null) {
                    val next = if (dragging == "start") range.moveStart(msFromX(event.x)) else range.moveEnd(msFromX(event.x))
                    range = next
                    onRangeChanged?.invoke(next)
                    invalidate()
                } else {
                    seekFromX(event.x)
                }
                return true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                dragging = null
                parent?.requestDisallowInterceptTouchEvent(false)
                performClick()
                return true
            }
        }
        return super.onTouchEvent(event)
    }

    override fun performClick(): Boolean {
        super.performClick()
        return true
    }

    private fun msFromX(x: Float): Int {
        val ratio = ((x - track.left) / track.width().coerceAtLeast(1f)).coerceIn(0f, 1f)
        return TrimRange.quantize((ratio * durationMs).roundToInt())
    }

    private fun seekFromX(x: Float) {
        val position = msFromX(x).coerceIn(range.startMs, range.endMs)
        positionMs = position
        onSeek?.invoke(position)
        invalidate()
    }
}
