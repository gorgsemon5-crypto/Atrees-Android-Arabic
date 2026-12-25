package com.atrees.phone

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

/**
 * The small orb that floats over other apps: the same sphere as the app's own, drawn natively
 * because a second WebView on a 4 GB phone is a memory tax for a 64dp circle.
 *
 * It shows the four states the in-app orb has - idle, listening, thinking, speaking - and it
 * only moves because he talked to it. Nothing here starts by itself.
 */
class OrbView(context: Context) : View(context) {
    enum class State { IDLE, LISTENING, THINKING, SPEAKING }

    var state: State = State.IDLE
        set(value) {
            field = value
            since = SystemClock.uptimeMillis()
            invalidate()
        }

    /** The microphone level while he talks, 0..1. Drives the listening pulse. */
    var level: Float = 0f
        set(value) {
            field = value.coerceIn(0f, 1f)
        }

    var onTap: (() -> Unit)? = null
    var onLongPress: (() -> Unit)? = null
    /** The window manager needs to move the window, not the view. */
    var onDrag: ((dx: Float, dy: Float) -> Unit)? = null

    private var since = SystemClock.uptimeMillis()
    private var downAt = 0L
    private var downX = 0f
    private var downY = 0f
    private var lastX = 0f
    private var lastY = 0f
    private var dragging = false

    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        color = Color.parseColor("#FF2A1F")
    }
    private val arcPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        color = Color.parseColor("#FFD9D2")
        strokeCap = Paint.Cap.ROUND
    }
    private val corePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE }

    override fun onDraw(canvas: Canvas) {
        val w = width.toFloat()
        val h = height.toFloat()
        val cx = w / 2f
        val cy = h / 2f
        val r = min(w, h) / 2f
        val t = (SystemClock.uptimeMillis() - since) / 1000f

        // The sphere: the same colours as the app's orb, lit from above.
        val breathe = when (state) {
            State.IDLE -> 1f + 0.02f * sin(t * 1.6f)
            State.LISTENING -> 1f + 0.05f * level + 0.02f * sin(t * 6f)
            State.THINKING -> 1f
            State.SPEAKING -> 1f + 0.04f * sin(t * 7f)
        }
        val rr = r * 0.78f * breathe
        paint.shader = RadialGradient(
            cx, cy - rr * 0.25f, rr * 1.35f,
            intArrayOf(Color.parseColor("#FF9A82"), Color.parseColor("#FF2A1F"), Color.parseColor("#8E0F12"), Color.parseColor("#1B0306")),
            floatArrayOf(0f, 0.38f, 0.7f, 1f),
            Shader.TileMode.CLAMP,
        )
        canvas.drawCircle(cx, cy, rr, paint)
        paint.shader = null

        // One thin ring, and a second wider one while he talks or it answers.
        ringPaint.strokeWidth = r * 0.035f
        ringPaint.alpha = when (state) {
            State.IDLE -> 150
            State.LISTENING -> 235
            State.THINKING -> 120
            State.SPEAKING -> 220
        }
        val ringR = when (state) {
            State.LISTENING -> r * (0.86f + 0.06f * level)
            State.SPEAKING -> r * (0.9f + 0.04f * sin(t * 7f))
            else -> r * 0.86f
        }
        canvas.drawCircle(cx, cy, ringR, ringPaint)

        // Thinking: an arc that turns, so it reads as working rather than waiting.
        if (state == State.THINKING) {
            arcPaint.strokeWidth = r * 0.07f
            arcPaint.alpha = 235
            val start = (t * 320f) % 360f
            canvas.drawArc(cx - r * 0.9f, cy - r * 0.9f, cx + r * 0.9f, cy + r * 0.9f, start, 110f, false, arcPaint)
        }

        // The hot point in the middle.
        canvas.drawCircle(cx, cy, r * 0.16f, corePaint)

        postInvalidateOnAnimation()
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                downAt = SystemClock.uptimeMillis()
                downX = event.rawX
                downY = event.rawY
                lastX = downX
                lastY = downY
                dragging = false
                postDelayed(longPress, 550)
                return true
            }
            MotionEvent.ACTION_MOVE -> {
                val dx = event.rawX - lastX
                val dy = event.rawY - lastY
                if (!dragging && (kotlin.math.abs(event.rawX - downX) > 12f || kotlin.math.abs(event.rawY - downY) > 12f)) {
                    dragging = true
                    removeCallbacks(longPress)
                }
                if (dragging) {
                    onDrag?.invoke(dx, dy)
                    lastX = event.rawX
                    lastY = event.rawY
                }
                return true
            }
            MotionEvent.ACTION_UP -> {
                removeCallbacks(longPress)
                if (!dragging && SystemClock.uptimeMillis() - downAt < 500) onTap?.invoke()
                return true
            }
            MotionEvent.ACTION_CANCEL -> {
                removeCallbacks(longPress)
                return true
            }
        }
        return super.onTouchEvent(event)
    }

    private val longPress = Runnable { onLongPress?.invoke() }
}
