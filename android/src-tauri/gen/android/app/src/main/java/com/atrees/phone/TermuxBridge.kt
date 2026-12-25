package com.atrees.phone

import android.content.ComponentName
import android.content.Context
import android.content.Intent

/**
 * The one place that hands a command to Termux, so every caller goes through the same door and
 * the same Android permission.
 */
object TermuxBridge {
    fun run(context: Context, path: String, args: Array<String>, workdir: String = ""): Boolean {
        val i = Intent().apply {
            component = ComponentName(TermuxPlugin.TERMUX, TermuxPlugin.SERVICE)
            action = TermuxPlugin.RUN_COMMAND
            putExtra("com.termux.RUN_COMMAND_PATH", path)
            putExtra("com.termux.RUN_COMMAND_ARGUMENTS", args)
            if (workdir.isNotBlank()) putExtra("com.termux.RUN_COMMAND_WORKDIR", workdir)
            putExtra("com.termux.RUN_COMMAND_BACKGROUND", true)
            putExtra("com.termux.RUN_COMMAND_SESSION_ACTION", "0")
        }
        return try {
            context.startService(i)
            true
        } catch (_: Exception) {
            false
        }
    }
}
