package com.atrees.phone

import android.content.ComponentName
import android.content.Context
import android.content.Intent

/**
 * The one place that hands a command to Termux, so every caller goes through the same door and
 * the same Android permission.
 */
object TermuxBridge {
    /**
     * visible: run it in a new Termux session and bring Termux to the front, so he watches the
     * command run and sees its output - the way he would do it with his own hands. That is what
     * he asked for; the app still reads the same output from the file afterwards.
     */
    fun run(context: Context, path: String, args: Array<String>, workdir: String = "", visible: Boolean = false): Boolean {
        val i = Intent().apply {
            component = ComponentName(TermuxPlugin.TERMUX, TermuxPlugin.SERVICE)
            action = TermuxPlugin.RUN_COMMAND
            putExtra("com.termux.RUN_COMMAND_PATH", path)
            putExtra("com.termux.RUN_COMMAND_ARGUMENTS", args)
            if (workdir.isNotBlank()) putExtra("com.termux.RUN_COMMAND_WORKDIR", workdir)
            putExtra("com.termux.RUN_COMMAND_BACKGROUND", !visible)
            putExtra("com.termux.RUN_COMMAND_SESSION_ACTION", if (visible) "1" else "0")
        }
        return try {
            context.startService(i)
            if (visible) {
                // Termux in front, on the session the command is running in.
                context.packageManager.getLaunchIntentForPackage(TermuxPlugin.TERMUX)?.let {
                    it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
                    context.startActivity(it)
                }
            }
            true
        } catch (_: Exception) {
            false
        }
    }
}
