package com.atrees.phone

import android.app.Application
import android.os.Build
import java.io.File
import java.io.PrintWriter
import java.io.StringWriter
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * The app closed on a phone the moment it opened, and all anyone could say was
 * "it closes": nothing recorded why. This writes the last crash to a file the app
 * reads on the next open, so a failure comes back as a sentence with the phone
 * model and the line it died on, instead of a guess.
 */
class AtreesApp : Application() {
    override fun onCreate() {
        super.onCreate()
        install()
    }

    private fun install() {
        val previous = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, error ->
            runCatching {
                val trace = StringWriter()
                error.printStackTrace(PrintWriter(trace))
                val whenIt = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date())
                val report = buildString {
                    append("قفل فجأة في $whenIt\n")
                    append("الموبايل: ${Build.MANUFACTURER} ${Build.MODEL}\n")
                    append("أندرويد: ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT})\n")
                    append("نسخة أتريس: ${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})\n\n")
                    append(trace.toString())
                }
                File(filesDir, CRASH_FILE).writeText(report)
            }
            previous?.uncaughtException(thread, error)
        }
    }

    companion object {
        /** Read by BrainPlugin's lastcrash command and cleared when it has been shown. */
        const val CRASH_FILE = "last-crash.txt"
    }
}
