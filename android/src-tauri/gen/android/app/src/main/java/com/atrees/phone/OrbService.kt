package com.atrees.phone

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.PixelFormat
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.WindowManager
import kotlin.math.max

/**
 * Keeps the orb on screen over other apps. Android only allows this window if he turned the
 * "appear on top" switch on for عتريس, and a foreground service is what keeps the window alive
 * while another app is in front - that is the notification he will see, and it is why the orb
 * survives leaving the app.
 *
 * Nothing is recorded and nothing is listened to: the orb is a face, the app does the hearing.
 */
class OrbService : Service() {
    companion object {
        const val CHANNEL = "atrees_orb"
        const val NOTIFICATION_ID = 4411
        const val ACTION_SHOW = "com.atrees.phone.orb.SHOW"
        const val ACTION_HIDE = "com.atrees.phone.orb.HIDE"
        const val ACTION_STATE = "com.atrees.phone.orb.STATE"
        const val ACTION_LEVEL = "com.atrees.phone.orb.LEVEL"
        const val EXTRA_STATE = "state"
        const val EXTRA_LEVEL = "level"
        private const val IDLE_HIDE_MS = 3 * 60 * 1000L

        fun canDraw(context: Context): Boolean = Settings.canDrawOverlays(context)

        @Volatile var running = false
            private set
        @Volatile var currentState = "idle"
            private set

        fun start(context: Context) {
            val i = Intent(context, OrbService::class.java).setAction(ACTION_SHOW)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(i) else context.startService(i)
        }

        fun stop(context: Context) {
            context.startService(Intent(context, OrbService::class.java).setAction(ACTION_HIDE))
        }

        fun setState(context: Context, state: String) {
            context.startService(Intent(context, OrbService::class.java).setAction(ACTION_STATE).putExtra(EXTRA_STATE, state))
        }

        fun setLevel(context: Context, level: Float) {
            context.startService(Intent(context, OrbService::class.java).setAction(ACTION_LEVEL).putExtra(EXTRA_LEVEL, level))
        }
    }

    private lateinit var wm: WindowManager
    private var orb: NeuralOrbView? = null
    private var params: WindowManager.LayoutParams? = null
    private val main = Handler(Looper.getMainLooper())
    private val hideWhenIdle = Runnable { stopSelf() }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        startForeground(NOTIFICATION_ID, notification())
        running = true
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_SHOW -> {
                show()
                touch()
            }
            ACTION_HIDE -> {
                remove()
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            }
            ACTION_STATE -> {
                val s = intent.getStringExtra(EXTRA_STATE) ?: "idle"
                currentState = s
                orb?.setPhase(
                    when (s) {
                        "listening" -> NeuralOrbView.Phase.LISTENING
                        "thinking" -> NeuralOrbView.Phase.THINKING
                        "speaking" -> NeuralOrbView.Phase.SPEAKING
                        else -> NeuralOrbView.Phase.IDLE
                    },
                )
                touch()
            }
            ACTION_LEVEL -> {
                orb?.setLevel(intent.getFloatExtra(EXTRA_LEVEL, 0f))
                touch()
            }
        }
        return START_NOT_STICKY
    }

    /** Any word from the app means it is awake: put the auto-hide clock back. */
    private fun touch() {
        main.removeCallbacks(hideWhenIdle)
        main.postDelayed(hideWhenIdle, IDLE_HIDE_MS)
    }

    private fun show() {
        if (orb != null || !canDraw(this)) return
        val size = (64 * resources.displayMetrics.density).toInt()
        val view = NeuralOrbView(this)
        val lp = WindowManager.LayoutParams(
            size, size,
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            else @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT,
        )
        lp.gravity = Gravity.TOP or Gravity.END
        lp.x = (12 * resources.displayMetrics.density).toInt()
        lp.y = (90 * resources.displayMetrics.density).toInt()
        view.onTap = { openApp() }
        view.onLongPress = {
            remove()
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
        }
        view.onDrag = { dx, dy ->
            lp.x = max(0, (lp.x - dx).toInt())
            lp.y = max(0, (lp.y + dy).toInt())
            try {
                wm.updateViewLayout(view, lp)
            } catch (_: IllegalArgumentException) {
                // The window went away under us (he revoked the permission mid-drag).
            }
        }
        try {
            wm.addView(view, lp)
            orb = view
            params = lp
        } catch (_: Exception) {
            stopSelf()
        }
    }

    private fun remove() {
        orb?.let {
            try {
                wm.removeView(it)
            } catch (_: Exception) {
            }
        }
        orb = null
        params = null
        running = false
    }

    private fun openApp() {
        val i = packageManager.getLaunchIntentForPackage(packageName) ?: return
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
        startActivity(i)
    }

    private fun notification(): Notification {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(CHANNEL, "عتريس فوق التطبيقات", NotificationManager.IMPORTANCE_LOW)
            ch.description = "الإشعار اللي بيخلي الكورة تفضل على الشاشة"
            nm.createNotificationChannel(ch)
        }
        val open = packageManager.getLaunchIntentForPackage(packageName)
        val pi = PendingIntent.getActivity(
            this, 0, open,
            PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0),
        )
        val b = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
            Notification.Builder(this, CHANNEL)
        else @Suppress("DEPRECATION") Notification.Builder(this)
        return b.setContentTitle("عتريس معاك")
            .setContentText("الكورة على الشاشة. دوس عليها تفتح، وامسكها شوية تقفلها.")
            .setSmallIcon(applicationInfo.icon)
            .setContentIntent(pi)
            .setOngoing(true)
            .build()
    }

    override fun onDestroy() {
        remove()
        main.removeCallbacks(hideWhenIdle)
        running = false
        super.onDestroy()
    }
}
