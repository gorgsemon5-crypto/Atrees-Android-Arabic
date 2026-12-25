package com.atrees.phone

import android.content.Context
import android.opengl.GLES30
import android.opengl.GLSurfaceView
import android.view.MotionEvent
import android.os.SystemClock
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import java.nio.ShortBuffer
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.atan
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * The app's neural orb, on the phone's own GPU, for the small window that floats over other apps.
 *
 * Same shaders (NeuralShaders.kt), same parameter table, same pipeline as
 * frontend/src/lib/neuralOrb.ts: a red dust cloud kneaded by the state, a 230-neuron web firing
 * synapses, two blur passes and the red tone map. He asked for the app's orb, not a lookalike.
 *
 * It reacts to every command and every reply: listening pulses with his voice, thinking folds
 * the cloud into sheets, speaking swells it. Nothing here listens or acts on its own.
 */
class NeuralOrbView(context: Context) : GLSurfaceView(context) {
    enum class Phase { IDLE, LISTENING, THINKING, SPEAKING }

    var onTap: (() -> Unit)? = null
    var onLongPress: (() -> Unit)? = null
    var onDrag: ((dx: Float, dy: Float) -> Unit)? = null

    private val renderer = OrbRenderer()

    init {
        setEGLContextClientVersion(3)
        setEGLConfigChooser(8, 8, 8, 8, 16, 0)
        holder.setFormat(android.graphics.PixelFormat.TRANSLUCENT)
        setZOrderOnTop(true)
        setPreserveEGLContextOnPause(true)
        setRenderer(renderer)
        renderMode = RENDERMODE_CONTINUOUSLY
    }

    /**
     * A low-RAM phone cannot fill a wide screen with a multi-pass shader and keep up: the same
     * orb is drawn into a smaller buffer and scaled up. On a glowing particle cloud that is
     * invisible, and it is a quarter of the pixels to shade.
     */
    private val fillScale: Float by lazy {
        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as android.app.ActivityManager
        if (am.isLowRamDevice) 0.55f else 0.8f
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (w > 0 && h > 0) holder.setFixedSize((w * fillScale).toInt().coerceAtLeast(8), (h * fillScale).toInt().coerceAtLeast(8))
    }

    override fun onWindowVisibilityChanged(visibility: Int) {
        super.onWindowVisibilityChanged(visibility)
        // Another app in front, the screen locked, or the window hidden: draw nothing at all
        // until it is back, instead of burning the battery behind something else.
        renderMode = if (visibility == android.view.View.VISIBLE) RENDERMODE_CONTINUOUSLY else RENDERMODE_WHEN_DIRTY
    }

    fun setPhase(phase: Phase) = queueEvent { renderer.phase = phase }

    /** His voice while he talks, 0..1. */
    fun setLevel(level: Float) = queueEvent { renderer.listen = level.coerceIn(0f, 1f) }

    private var downAt = 0L
    private var downX = 0f
    private var downY = 0f
    private var lastX = 0f
    private var lastY = 0f
    private var dragging = false

    private val longPress = Runnable { onLongPress?.invoke() }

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
                if (!dragging && (abs(event.rawX - downX) > 12f || abs(event.rawY - downY) > 12f)) {
                    dragging = true
                    removeCallbacks(longPress)
                }
                if (dragging) {
                    onDrag?.invoke(event.rawX - lastX, event.rawY - lastY)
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

    /** The ten rows of frontend/src/lib/orbStates.ts, in PARAM_NAMES order. */
    private class OrbRenderer : Renderer {
        @Volatile var phase: Phase = Phase.IDLE
        @Volatile var listen = 0f

        private val params = FloatArray(16)
        private var target = ROWS.getValue("idle")
        private var stateAge = 0f
        private var sinceWake = -1f
        private var sinceDone = -1f
        private var lastPhase = Phase.IDLE
        private var t0 = 0L
        private var t = 0f
        private var lastFrame = 0L
        private var frameDt = 0f

        // integrated phases, as in the reference
        private var yaw = 0f
        private var field = 0f
        private var pulse = 0f
        private var ringspin = 0f
        private var swirl = 0f

        private var size = 0
        private var ready = false
        private var grains = 0
        private var dust = 0

        private var grainProg = 0
        private var pointProg = 0
        private var copyProg = 0
        private var blurProg = 0
        private var compProg = 0

        private var grainVao = 0
        private var dustVao = 0
        private var pointVao = 0
        private var quadVao = 0
        private var pointBuf = 0
        private var pointData = FloatArray(4 * 120000)
        private val pointScratch = ByteBuffer.allocateDirect(4 * 120000 * 4).order(ByteOrder.nativeOrder()).asFloatBuffer()

        private class Target(var fb: Int = 0, var tex: Int = 0, var w: Int = 0, var h: Int = 0)
        private val targets = HashMap<String, Target>()

        private val web = Web(7)

        override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
            GLES30.glDisable(GLES30.GL_DEPTH_TEST)
            GLES30.glDisable(GLES30.GL_CULL_FACE)
            grainProg = program(NeuralShaders.GRAIN_VS, NeuralShaders.ADD_FS)
            pointProg = program(NeuralShaders.POINT_VS, NeuralShaders.ADD_FS)
            copyProg = program(NeuralShaders.QUAD_VS, NeuralShaders.COPY_FS)
            blurProg = program(NeuralShaders.QUAD_VS, NeuralShaders.BLUR_FS)
            compProg = program(NeuralShaders.QUAD_VS, NeuralShaders.COMPOSITE_FS)
            val vaos = IntArray(1)
            GLES30.glGenVertexArrays(1, vaos, 0)
            quadVao = vaos[0]
            t0 = System.nanoTime()
            lastFrame = t0
            size = 0
            grains = 0
            targets.clear()
            pointBuf = 0
            ready = grainProg != 0 && compProg != 0
        }

        override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
            if (!ready) return
            val s = max(8, min(width, height))
            if (s == size && grains > 0) return
            size = s
            // The reference is 96k grains at 1080 px; the gain formula keeps the light the same.
            grains = if (s >= 512) 96000 else if (s >= 256) 40000 else 16000
            dust = max(64, grains / 24)
            buildCloud()
            buildTargets()
        }

        private var drawnAt = 0L

        override fun onDrawFrame(gl: GL10?) {
            if (!ready || size < 8) return
            val now = System.nanoTime()
            // 30 frames a second while it only breathes or thinks, 60 while he is talking to it.
            // Nothing on screen moves fast enough to need more, and this is the whole screen.
            val minFrame = if (phase == Phase.IDLE || phase == Phase.THINKING) 32_000_000L else 15_000_000L
            if (now - drawnAt < minFrame) return
            drawnAt = now
            t = (now - t0) / 1e9f
            val dt = min(0.1f, max(0f, (now - lastFrame) / 1e9f))
            lastFrame = now
            frameDt = dt
            stepPhase(dt)
            render()
        }

        /** Which row of the table the orb is on, and the beats that follow a command or a reply. */
        private fun stepPhase(dt: Float) {
            val p = phase
            if (p != lastPhase) {
                stateAge = 0f
                if (p == Phase.LISTENING) sinceWake = 0f
                if (p == Phase.IDLE && lastPhase == Phase.SPEAKING) sinceDone = 0f
                lastPhase = p
            }
            stateAge += dt
            if (sinceWake >= 0f) sinceWake += dt
            if (sinceDone >= 0f) sinceDone += dt
            if (sinceWake > 1.2f) sinceWake = -1f
            if (sinceDone > 2.0f) sinceDone = -1f
            target = ROWS.getValue(
                when (p) {
                    Phase.IDLE -> "idle"
                    Phase.LISTENING -> "listen"
                    Phase.THINKING -> "hard"
                    Phase.SPEAKING -> "speak"
                },
            )
            // ease toward the row the way the app does, so a change never snaps
            val k = 1f - exp(-dt / 0.32f)
            for (j in params.indices) params[j] += (target[j] - params[j]) * k
        }

        private fun p(name: Int) = params[name]

        private fun render() {
            val S = size
            val SC = S / 1080f
            val morph = p(0)
            val ring = p(1)
            val heat = p(6)
            yaw += p(2) * 0.55f * frameDt
            field += p(3) * 0.32f * frameDt
            pulse += p(5) * frameDt
            ringspin += ring * 1.2f * frameDt
            swirl += p(2) * 0.3f * frameDt

            val th = (TAU * t) / LOOP_S
            val amp = if (phase == Phase.SPEAKING) (0.55f + 0.35f * sin(t * 9.1f) + 0.2f * sin(t * 23.7f)).coerceIn(0.1f, 1f) else 0f
            val vl = if (phase == Phase.LISTENING) listen else 0f
            val breathe = sin(10 * th)
            val wk = if (sinceWake in 0f..0.6f) sinceWake / 0.6f else -1f
            val pop = if (wk >= 0f) sin(Math.PI.toFloat() * wk) * 0.12f else 0f
            val flash = if (sinceDone in 0f..1.7f) smooth(sinceDone / 0.18f) * exp(-max(0f, sinceDone - 0.18f) / 0.35f) else 0f
            val R = S * 0.24f * (1 + 0.02f * breathe + 0.1f * amp + pop + 0.04f * heat - 0.05f * flash)
            val C = S / 2f
            val pitch = 0.42f + 0.12f * sin(th)
            val phi = TAU * field

            val acc = target("acc", S, S)
            val h = max(2, S shr 1)
            val q = max(1, S shr 2)
            val half = target("half", h, h)
            val halfTmp = target("halfTmp", h, h)
            val halfBlur = target("halfBlur", h, h)
            val quarter = target("quarter", q, q)
            val quarterTmp = target("quarterTmp", q, q)
            val quarterBlur = target("quarterBlur", q, q)

            GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, acc.fb)
            GLES30.glViewport(0, 0, S, S)
            GLES30.glClearColor(0f, 0f, 0f, 0f)
            GLES30.glClear(GLES30.GL_COLOR_BUFFER_BIT)
            GLES30.glEnable(GLES30.GL_BLEND)
            GLES30.glBlendFunc(GLES30.GL_ONE, GLES30.GL_ONE)

            GLES30.glUseProgram(grainProg)
            set(grainProg, "uTh", th)
            set(grainProg, "uPhi", phi)
            set(grainProg, "uYaw", yaw)
            set(grainProg, "uPitch", pitch)
            set(grainProg, "uRingAng", ringspin * TAU)
            set(grainProg, "uSwirl", swirl)
            set(grainProg, "uTime", t)
            set(grainProg, "uVl", vl)
            set(grainProg, "uAmp", amp)
            set(grainProg, "uWk", wk)
            set(grainProg, "uBreathe", breathe)
            set(grainProg, "uMorph", morph)
            set(grainProg, "uRing", ring)
            set(grainProg, "uHeat", heat)
            set(grainProg, "uBright", p(10))
            set(grainProg, "uRipple", p(8))
            set(grainProg, "uScatter", p(15))
            set(grainProg, "uEnergy", p(13))
            set(grainProg, "uFlush", p(14))
            set(grainProg, "uEmber", p(7))
            set(grainProg, "uEmberPhase", (16 * t) / LOOP_S)
            set(grainProg, "uR", R)
            set(grainProg, "uPS", 1f)
            set2(grainProg, "uC", C, C)
            set2(grainProg, "uRes", S.toFloat(), S.toFloat())
            set(grainProg, "uGain", REF_GRAIN_DENSITY / (grains.toFloat() / (S * S).toFloat()))
            seti(grainProg, "uKind", 0)
            GLES30.glBindVertexArray(grainVao)
            GLES30.glDrawArrays(GLES30.GL_POINTS, 0, grains)
            GLES30.glBindVertexArray(dustVao)
            seti(grainProg, "uKind", 1)
            set(grainProg, "uGain", REF_DUST_DENSITY / (dust.toFloat() / (S * S).toFloat()))
            GLES30.glDrawArrays(GLES30.GL_POINTS, 0, dust)
            if (p(7) > 0.01f) {
                seti(grainProg, "uKind", 2)
                set(grainProg, "uGain", sqrt(12000f / dust))
                GLES30.glDrawArrays(GLES30.GL_POINTS, 0, dust)
            }

            val n = buildWeb(th, phi, pitch, R, C, S.toFloat(), amp, flash, morph, ring, heat)
            if (n > 0) {
                GLES30.glUseProgram(pointProg)
                set2(pointProg, "uRes", S.toFloat(), S.toFloat())
                set(pointProg, "uPS", 1f)
                GLES30.glBindVertexArray(pointVao)
                GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, pointBuf)
                pointScratch.clear()
                pointScratch.put(pointData, 0, n * 4)
                pointScratch.position(0)
                pointScratch.limit(n * 4)
                GLES30.glBufferSubData(GLES30.GL_ARRAY_BUFFER, 0, n * 16, pointScratch)
                GLES30.glDrawArrays(GLES30.GL_POINTS, 0, n)
            }
            GLES30.glDisable(GLES30.GL_BLEND)

            pass(copyProg, acc, half, h, h)
            blur(half, halfTmp, halfBlur, (5.5f * SC) / 2f)
            pass(copyProg, half, quarter, q, q)
            blur(quarter, quarterTmp, quarterBlur, 10f * SC)

            GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, 0)
            GLES30.glViewport(0, 0, S, S)
            GLES30.glClearColor(0f, 0f, 0f, 0f)
            GLES30.glClear(GLES30.GL_COLOR_BUFFER_BIT)
            GLES30.glUseProgram(compProg)
            bindTex(0, acc, compProg, "uA")
            bindTex(1, halfBlur, compProg, "uM")
            bindTex(2, quarterBlur, compProg, "uW")
            set2(compProg, "uRes", S.toFloat(), S.toFloat())
            set2(compProg, "uC", C, C)
            set(compProg, "uR", R)
            set(compProg, "uSC", SC)
            set(compProg, "uHeat", heat)
            set(compProg, "uBreathe", breathe)
            set(compProg, "uAmp", amp)
            set(compProg, "uCore", p(11) + 1.4f * amp + 2.5f * flash)
            set(compProg, "uGlitch", p(9))
            set(compProg, "uTime", t)
            set(compProg, "uWakeU", if (sinceWake in 0f..0.9f) sinceWake / 0.9f else -1f)
            set(compProg, "uDoneU", if (sinceDone in 0f..0.9f) sinceDone / 0.9f else -1f)
            set2(compProg, "uHue", 1f, 0f)
            GLES30.glBindVertexArray(quadVao)
            GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3)
            GLES30.glBindVertexArray(0)
        }

        // ---------------------------------------------------------------- the web
        private fun buildWeb(
            th: Float, phi: Float, pitch: Float, R: Float, C: Float, S: Float,
            amp: Float, flash: Float, morph: Float, ring: Float, heat: Float,
        ): Int {
            val fire = p(4)
            val scatter = p(15)
            val tau = stateAge
            val settle = 0.07f * exp(-tau / 0.55f) * sin(tau * 7.5f)
            val sx = web.sx
            val sy = web.sy
            val dep = web.dep
            for (i in 0 until web.nn) {
                val s = web.seed[i]
                val k = 0.72f + 0.1f * max(morph, ring) + 0.04f * sin(12 * th + s) + 0.05f * amp * sin(66 * th + s * 2)
                var x = web.pos[i * 3] * k + 0.035f * sin(th * 2 + s) + 0.02f * sin(th * 5 + s * 3) + settle * web.jit[i * 3]
                var y = web.pos[i * 3 + 1] * k + 0.035f * sin(th * 3 + s * 2) + 0.02f * cos(th * 4 + s) + settle * web.jit[i * 3 + 1]
                var z = web.pos[i * 3 + 2] * k + 0.035f * cos(th * 2 + s * 1.7f) + settle * web.jit[i * 3 + 2]
                val w = warp3(x, y, z, phi, morph, th)
                x = w[0]; y = w[1]; z = w[2]
                if (scatter > 0.001f) {
                    val sc = scatter3(x, y, z, phi, scatter * 0.8f)
                    x = sc[0]; y = sc[1]; z = sc[2]
                }
                val rr = rot3(x, y, z, yaw, pitch)
                val pp = 3.4f / (3.4f - rr[2])
                sx[i] = C + rr[0] * R * pp
                sy[i] = C + rr[1] * R * pp
                dep[i] = min(1f, max(0f, (rr[2] + 1.2f) / 2.4f))
            }
            val vis = 0.35f + 0.65f * max(morph, ring)
            val fireLevel = fire + 0.3f * amp + 0.8f * flash
            val flashN = web.flashN
            java.util.Arrays.fill(flashN, 0f)
            val out = pointData
            val cap = out.size / 4
            var n = 0
            for (e in 0 until web.ne) {
                var a = web.edges[e * 2].toInt()
                var b = web.edges[e * 2 + 1].toInt()
                if (web.dir[e] > 0.5f) { val tmp = a; a = b; b = tmp }
                val bend = web.bend[e] * (1 + 0.35f * sin(th * 3 + e)) + settle * 0.6f * sin(e * 1.7f)
                val mx = (sx[a] + sx[b]) / 2f - (sy[b] - sy[a]) * bend
                val my = (sy[a] + sy[b]) / 2f + (sx[b] - sx[a]) * bend
                val len = hyp2(sx[b] - sx[a], sy[b] - sy[a])
                val m = max(8, len.toInt() * 2)
                val d = (dep[a] + dep[b]) / 2f
                val ws = (0.05f + 0.16f * d * d) * (vis + 0.4f * amp + 0.3f * heat) * 2f
                for (j in 0 until m) {
                    val u = j.toFloat() / (m - 1)
                    val iu = 1 - u
                    n = put(n, cap, S, iu * iu * sx[a] + 2 * iu * u * mx + u * u * sx[b], iu * iu * sy[a] + 2 * iu * u * my + u * u * sy[b], ws, 0f)
                }
                val gate = smooth((fireLevel - web.rank[e]) * 3f)
                if (gate > 0f) {
                    val head = (web.off[e] + web.spd[e] * pulse) % 1f
                    val fadeHead = sin(Math.PI.toFloat() * head).pow(0.6f)
                    val hw = gate * (0.6f + 1.4f * d) * 0.55f * (0.45f + 0.55f * vis) * (120f / m) * 0.5f
                    for (j in 0 until m) {
                        val u = j.toFloat() / (m - 1)
                        val tl = min(1f, max(0f, head - u * (0.18f + 0.1f * heat)))
                        val fade = (1 - u).pow(2) * fadeHead
                        val it = 1 - tl
                        n = put(n, cap, S, it * it * sx[a] + 2 * it * tl * mx + tl * tl * sx[b], it * it * sy[a] + 2 * it * tl * my + tl * tl * sy[b], 0f, fade * hw)
                    }
                    flashN[b] += gate * exp(-(((1 - head) / 0.12f) * ((1 - head) / 0.12f)))
                    flashN[a] += gate * 0.5f * exp(-((head / 0.12f) * (head / 0.12f)))
                }
            }
            for (i in 0 until web.nn) {
                n = put(n, cap, S, sx[i], sy[i], 0f, 0.3f * (0.6f + 1.6f * dep[i] * dep[i]) * (1 + 2.5f * min(1.5f, flashN[i])) * vis)
            }
            return n
        }

        private fun put(n: Int, cap: Int, S: Float, x: Float, y: Float, d: Float, hot: Float): Int {
            if (n >= cap || x < 0f || y < 0f || x >= S || y >= S) return n
            pointData[n * 4] = x
            pointData[n * 4 + 1] = y
            pointData[n * 4 + 2] = d
            pointData[n * 4 + 3] = hot
            return n + 1
        }

        // ---------------------------------------------------------------- gl helpers
        private fun buildCloud() {
            val rnd = Rng(11)
            val g = FloatArray(grains * 12)
            for (i in 0 until grains) {
                var x = rnd.gauss()
                var y = rnd.gauss()
                var z = rnd.gauss()
                val l = hyp2(x, hyp2(y, z)).takeIf { it > 0f } ?: 1f
                x /= l; y /= l; z /= l
                val o = i * 12
                g[o] = x; g[o + 1] = y; g[o + 2] = z; g[o + 3] = rnd.next().pow(3) * 0.1f
                g[o + 4] = rnd.next().pow(2) * 0.9f + 0.1f
                g[o + 5] = rnd.next().pow(3)
                g[o + 6] = rnd.next()
                g[o + 7] = rnd.next()
                g[o + 8] = if (i % 2 == 0) 1f else 0f
                g[o + 9] = rnd.next()
                g[o + 10] = rnd.gauss()
                g[o + 11] = rnd.gauss()
            }
            grainVao = vao(g, intArrayOf(4, 4, 4))

            val d = FloatArray(dust * 12)
            for (i in 0 until dust) {
                val o = i * 12
                d[o] = sqrt(rnd.next())
                d[o + 1] = acos(rnd.next() * 2 - 1)
                d[o + 2] = rnd.next() * TAU
                d[o + 3] = if (rnd.next() < 0.5f) -1f else 1f
                d[o + 4] = rnd.next()
                d[o + 5] = 0.6f + rnd.next() * 1.1f
            }
            dustVao = vao(d, intArrayOf(4, 4, 4))

            if (pointBuf == 0) {
                val bufs = IntArray(1)
                GLES30.glGenBuffers(1, bufs, 0)
                pointBuf = bufs[0]
            }
            GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, pointBuf)
            GLES30.glBufferData(GLES30.GL_ARRAY_BUFFER, pointData.size * 4, null, GLES30.GL_DYNAMIC_DRAW)
            val vaos = IntArray(1)
            GLES30.glGenVertexArrays(1, vaos, 0)
            pointVao = vaos[0]
            GLES30.glBindVertexArray(pointVao)
            GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, pointBuf)
            GLES30.glEnableVertexAttribArray(0)
            GLES30.glVertexAttribPointer(0, 4, GLES30.GL_FLOAT, false, 16, 0)
            GLES30.glBindVertexArray(0)
        }

        private fun vao(data: FloatArray, sizes: IntArray): Int {
            val vaos = IntArray(1)
            GLES30.glGenVertexArrays(1, vaos, 0)
            GLES30.glBindVertexArray(vaos[0])
            val bufs = IntArray(1)
            GLES30.glGenBuffers(1, bufs, 0)
            GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, bufs[0])
            val fb = ByteBuffer.allocateDirect(data.size * 4).order(ByteOrder.nativeOrder()).asFloatBuffer()
            fb.put(data)
            fb.position(0)
            GLES30.glBufferData(GLES30.GL_ARRAY_BUFFER, data.size * 4, fb, GLES30.GL_STATIC_DRAW)
            val stride = sizes.sum() * 4
            var off = 0
            for (i in sizes.indices) {
                GLES30.glEnableVertexAttribArray(i)
                GLES30.glVertexAttribPointer(i, sizes[i], GLES30.GL_FLOAT, false, stride, off)
                off += sizes[i] * 4
            }
            GLES30.glBindVertexArray(0)
            return vaos[0]
        }

        private fun buildTargets() {
            val S = size
            val h = max(2, S shr 1)
            val q = max(1, S shr 2)
            target("acc", S, S)
            target("half", h, h)
            target("halfTmp", h, h)
            target("halfBlur", h, h)
            target("quarter", q, q)
            target("quarterTmp", q, q)
            target("quarterBlur", q, q)
        }

        private fun target(name: String, w: Int, h: Int): Target {
            val old = targets[name]
            if (old != null && old.w == w && old.h == h) return old
            if (old != null) {
                GLES30.glDeleteFramebuffers(1, intArrayOf(old.fb), 0)
                GLES30.glDeleteTextures(1, intArrayOf(old.tex), 0)
            }
            val texs = IntArray(1)
            GLES30.glGenTextures(1, texs, 0)
            val tex = texs[0]
            GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, tex)
            GLES30.glTexImage2D(GLES30.GL_TEXTURE_2D, 0, GLES30.GL_RGBA16F, w, h, 0, GLES30.GL_RGBA, GLES30.GL_HALF_FLOAT, null)
            GLES30.glTexParameteri(GLES30.GL_TEXTURE_2D, GLES30.GL_TEXTURE_MIN_FILTER, GLES30.GL_LINEAR)
            GLES30.glTexParameteri(GLES30.GL_TEXTURE_2D, GLES30.GL_TEXTURE_MAG_FILTER, GLES30.GL_LINEAR)
            GLES30.glTexParameteri(GLES30.GL_TEXTURE_2D, GLES30.GL_TEXTURE_WRAP_S, GLES30.GL_CLAMP_TO_EDGE)
            GLES30.glTexParameteri(GLES30.GL_TEXTURE_2D, GLES30.GL_TEXTURE_WRAP_T, GLES30.GL_CLAMP_TO_EDGE)
            val fbs = IntArray(1)
            GLES30.glGenFramebuffers(1, fbs, 0)
            GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, fbs[0])
            GLES30.glFramebufferTexture2D(GLES30.GL_FRAMEBUFFER, GLES30.GL_COLOR_ATTACHMENT0, GLES30.GL_TEXTURE_2D, tex, 0)
            GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, 0)
            val t = Target(fbs[0], tex, w, h)
            targets[name] = t
            return t
        }

        private fun pass(prog: Int, src: Target, dst: Target, w: Int, h: Int) {
            GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, dst.fb)
            GLES30.glViewport(0, 0, w, h)
            GLES30.glUseProgram(prog)
            bindTex(0, src, prog, "uT")
            GLES30.glBindVertexArray(quadVao)
            GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3)
        }

        private fun blur(src: Target, tmp: Target, dst: Target, sigma: Float) {
            GLES30.glUseProgram(blurProg)
            set(blurProg, "uSigma", sigma)
            set2(blurProg, "uDir", 1f / src.w, 0f)
            pass(blurProg, src, tmp, tmp.w, tmp.h)
            set2(blurProg, "uDir", 0f, 1f / src.h)
            pass(blurProg, tmp, dst, dst.w, dst.h)
        }

        private fun bindTex(unit: Int, t: Target, prog: Int, name: String) {
            GLES30.glActiveTexture(GLES30.GL_TEXTURE0 + unit)
            GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, t.tex)
            seti(prog, name, unit)
        }

        private fun loc(prog: Int, name: String): Int {
            val m = uniforms.getOrPut(prog) { HashMap() }
            return m.getOrPut(name) { GLES30.glGetUniformLocation(prog, name) }
        }

        private val uniforms = HashMap<Int, HashMap<String, Int>>()

        private fun set(prog: Int, name: String, v: Float) = GLES30.glUniform1f(loc(prog, name), v)
        private fun set2(prog: Int, name: String, x: Float, y: Float) = GLES30.glUniform2f(loc(prog, name), x, y)
        private fun seti(prog: Int, name: String, v: Int) = GLES30.glUniform1i(loc(prog, name), v)

        private fun program(vs: String, fs: String): Int {
            val v = shader(GLES30.GL_VERTEX_SHADER, vs)
            val f = shader(GLES30.GL_FRAGMENT_SHADER, fs)
            val p = GLES30.glCreateProgram()
            GLES30.glAttachShader(p, v)
            GLES30.glAttachShader(p, f)
            GLES30.glLinkProgram(p)
            val ok = IntArray(1)
            GLES30.glGetProgramiv(p, GLES30.GL_LINK_STATUS, ok, 0)
            if (ok[0] == 0) {
                android.util.Log.e("AtreesOrb", "link: " + GLES30.glGetProgramInfoLog(p))
                return 0
            }
            return p
        }

        private fun shader(type: Int, src: String): Int {
            val s = GLES30.glCreateShader(type)
            GLES30.glShaderSource(s, src)
            GLES30.glCompileShader(s)
            val ok = IntArray(1)
            GLES30.glGetShaderiv(s, GLES30.GL_COMPILE_STATUS, ok, 0)
            if (ok[0] == 0) android.util.Log.e("AtreesOrb", "compile: " + GLES30.glGetShaderInfoLog(s))
            return s
        }

        companion object {
            private const val TAU = 6.2831855f
            private const val LOOP_S = 24.2f
            private const val REF_GRAIN_DENSITY = 288000f / (1080f * 1080f)
            private const val REF_DUST_DENSITY = 12000f / (1080f * 1080f)

            private fun smooth(x: Float): Float {
                val v = x.coerceIn(0f, 1f)
                return v * v * v * (v * (6 * v - 15) + 10)
            }

            private fun rot3(x: Float, y: Float, z: Float, yaw: Float, pitch: Float): FloatArray {
                val x1 = x * cos(yaw) + z * sin(yaw)
                val z1 = -x * sin(yaw) + z * cos(yaw)
                return floatArrayOf(x1, y * cos(pitch) - z1 * sin(pitch), y * sin(pitch) + z1 * cos(pitch))
            }

            private fun warp3(x0: Float, y0: Float, z0: Float, phi: Float, T: Float, th: Float): FloatArray {
                if (T < 1e-4f) return floatArrayOf(x0, y0, z0)
                var x = x0
                var y = y0
                var z = z0
                val ax = cos(th * 2 + 0.6f)
                val az = sin(th * 2 + 0.6f)
                val d = x * ax + z * az
                val k = 1 - 0.5f * T
                x -= d * ax * (1 - k)
                z -= d * az * (1 - k)
                val a = T * (2.6f * y + 1.1f * sin(phi + 1.8f * x))
                val x1 = x * cos(a) + z * sin(a)
                z = -x * sin(a) + z * cos(a)
                x = x1
                val b = T * (1.5f * sin(phi + 1.4f * y) + 0.9f * x)
                val x2 = x * cos(b) - y * sin(b)
                y = x * sin(b) + y * cos(b)
                x = x2
                x += T * 0.42f * sin(1.3f * y + phi + 0.7f * z)
                y += T * 0.22f * sin(1.1f * z - phi + x)
                z += T * 0.42f * sin(1.2f * x + phi * 2 + 0.5f)
                return floatArrayOf(x, y, z)
            }

            private fun scatter3(x: Float, y: Float, z: Float, phi: Float, s: Float): FloatArray {
                val dx = sin(3.1f * y + 1.7f * z + phi) + 0.5f * sin(7.3f * z - 5.1f * x + 2 * phi)
                val dy = sin(2.7f * z + 2.3f * x - phi) + 0.5f * sin(6.7f * x + 4.3f * y - phi)
                val dz = sin(3.3f * x + 1.9f * y + 0.5f * phi) + 0.5f * sin(5.9f * y - 6.1f * z + phi)
                return floatArrayOf(x + s * 0.22f * dx, y + s * 0.22f * dy, z + s * 0.22f * dz)
            }

            /** The ten rows of frontend/src/lib/orbStates.ts ORB_PARAMS. */
            private val ROWS: Map<String, FloatArray> = mapOf(
                "idle" to floatArrayOf(0f, 0f, 0.35f, 0.10f, 0.10f, 0.5f, 0f, 0f, 0f, 0f, 0.85f, 0.15f, 0f, 0.05f, 0f, 0f),
                "wake" to floatArrayOf(0.04f, 0f, 0.70f, 0.20f, 0.35f, 1.0f, 0.15f, 0f, 0.3f, 0f, 1.15f, 0.45f, 0f, 0.60f, 1.0f, 0f),
                "listen" to floatArrayOf(0.08f, 0f, 0.45f, 0.20f, 0.20f, 0.8f, 0.05f, 0f, 1.0f, 0f, 1.0f, 0.30f, 0f, 0.20f, 0f, 0.12f),
                "easy" to floatArrayOf(0.40f, 0f, 0.60f, 0.35f, 0.25f, 1.0f, 0.12f, 0f, 0f, 0f, 1.0f, 0.35f, 1f, 0.30f, 0f, 0f),
                "normal" to floatArrayOf(0.70f, 0f, 1.0f, 0.60f, 0.50f, 1.6f, 0.35f, 0.15f, 0f, 0f, 1.10f, 0.50f, 2f, 0.55f, 0f, 0f),
                "hard" to floatArrayOf(1.0f, 0f, 2.0f, 1.10f, 0.97f, 2.8f, 0.95f, 1.0f, 0f, 0f, 1.30f, 1.0f, 3f, 0.80f, 0f, 0f),
                "tool" to floatArrayOf(0.35f, 0.9f, 1.20f, 0.80f, 0.45f, 2.0f, 0.35f, 0f, 0f, 0f, 1.10f, 0.55f, 0f, 0.45f, 0f, 0f),
                "speak" to floatArrayOf(0.62f, 0f, 0.80f, 0.50f, 0.60f, 1.6f, 0.30f, 0.10f, 0f, 0f, 1.15f, 0.60f, 0f, 0.60f, 0f, 0f),
                "success" to floatArrayOf(0.04f, 0f, 0.60f, 0.30f, 0.30f, 1.0f, 0.20f, 0f, 0f, 0f, 1.30f, 0.70f, 0f, 0.80f, 0.60f, 0f),
                "error" to floatArrayOf(0.20f, 0f, 0.20f, 0.10f, 0.05f, 0.3f, 0f, 0f, 0f, 1f, 0.70f, 0.10f, 0f, 0f, 0f, 1.0f),
            )
        }
    }

    companion object {
        /** hypot, spelled for floats: the stdlib overload this build resolves wants doubles. */
        fun hyp2(a: Float, b: Float): Float = sqrt(a * a + b * b)
    }

    /** The same web of 230 neurons the app builds, with the same seeded random stream. */
    private class Web(seedValue: Int) {
        val nn = 230
        val pos = FloatArray(nn * 3)
        var ne = 0
        var edges = ShortArray(0)
        var off = FloatArray(0)
        var spd = FloatArray(0)
        var rank = FloatArray(0)
        var bend = FloatArray(0)
        var dir = FloatArray(0)
        val seed = FloatArray(nn)
        val jit = FloatArray(nn * 3)
        val sx = FloatArray(nn)
        val sy = FloatArray(nn)
        val dep = FloatArray(nn)
        val flashN = FloatArray(nn)

        init {
            val rnd = Rng(seedValue)
            for (i in 0 until nn) {
                val r = 0.25f + 0.72f * rnd.next().pow(0.6f)
                val th = acos(rnd.next() * 2 - 1)
                val ph = rnd.next() * 6.2831855f
                pos[i * 3] = r * sin(th) * cos(ph)
                pos[i * 3 + 1] = r * cos(th)
                pos[i * 3 + 2] = r * sin(th) * sin(ph)
            }
            val seen = HashSet<Long>()
            val list = ArrayList<Int>()
            for (i in 0 until nn) {
                val near = ArrayList<Pair<Float, Int>>()
                for (j in 0 until nn) {
                    if (j == i) continue
                    val d = hyp2(
                        pos[j * 3] - pos[i * 3],
                        hyp2(pos[j * 3 + 1] - pos[i * 3 + 1], pos[j * 3 + 2] - pos[i * 3 + 2]),
                    )
                    near.add(d to j)
                }
                near.sortBy { it.first }
                for ((d, j) in near.take(3)) {
                    val lo = min(i, j)
                    val hi = max(i, j)
                    val key = lo.toLong() * nn + hi
                    if (d < 0.45f && seen.add(key)) {
                        list.add(lo)
                        list.add(hi)
                    }
                }
            }
            ne = list.size / 2
            edges = ShortArray(list.size) { list[it].toShort() }
            val f = { g: () -> Float -> FloatArray(ne) { g() } }
            off = f { rnd.next() }
            spd = f { (1 + (rnd.next() * 3).toInt()).toFloat() }
            rank = f { rnd.next() }
            bend = f { rnd.gauss() * 0.18f }
            dir = f { if (rnd.next() < 0.5f) 0f else 1f }
            for (i in 0 until nn) seed[i] = rnd.next() * 6.2831855f
            for (i in 0 until nn * 3) jit[i] = rnd.gauss()
        }
    }

    /** mulberry32 and a normal sample, the same stream the app seeds its web with. */
    private class Rng(seed: Int) {
        private var a: Int = seed
        fun next(): Float {
            a += 0x6D2B79F5
            var t = a
            t = (t xor (t ushr 15)) * (t or 1)
            t = t xor (t + (t xor (t ushr 7)) * (t or 61))
            return ((t xor (t ushr 14)).toLong() and 0xFFFFFFFFL).toFloat() / 4294967296f
        }
        fun gauss(): Float {
            var u = next()
            if (u <= 1e-7f) u = 1e-7f
            return sqrt(-2f * kotlin.math.ln(u)) * cos(6.2831855f * next())
        }
    }
}
