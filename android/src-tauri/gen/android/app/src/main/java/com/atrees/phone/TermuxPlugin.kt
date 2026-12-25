package com.atrees.phone

import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class TermuxRunArgs {
    var command: String = ""
    var args: List<String> = emptyList()
    var workdir: String = ""
    var background: Boolean = true
}

/**
 * The bridge to Termux: the only honest way for Atrees to do real work on this phone without
 * root. Termux runs the command; we only ask it to, with Android's own permission.
 *
 * What it can do depends on what he installs inside Termux - nothing is bundled, nothing is
 * downloaded behind his back, and every command is one he asked for.
 */
@TauriPlugin
class TermuxPlugin(private val activity: android.app.Activity) : Plugin(activity) {
    companion object {
        const val TERMUX = "com.termux"
        const val RUN_COMMAND = "com.termux.RUN_COMMAND"
        const val PERMISSION = "com.termux.permission.RUN_COMMAND"
        const val SERVICE = "com.termux.app.RunCommandService"
    }

    private fun installed(): Boolean = try {
        activity.packageManager.getPackageInfo(TERMUX, 0)
        true
    } catch (_: PackageManager.NameNotFoundException) {
        false
    }

    private fun allowed(): Boolean =
        activity.checkSelfPermission(PERMISSION) == PackageManager.PERMISSION_GRANTED

    @Command
    fun status(invoke: Invoke) {
        val o = JSObject()
        o.put("installed", installed())
        o.put("allowed", allowed())
        invoke.resolve(o)
    }

    /** Opens Termux's own page so he can install it, or Termux itself if it is there. */
    @Command
    fun open(invoke: Invoke) {
        val o = JSObject()
        val launch = if (installed()) activity.packageManager.getLaunchIntentForPackage(TERMUX) else null
        try {
            if (launch != null) {
                activity.startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                o.put("opened", "termux")
            } else {
                // F-Droid's page: the Play build is not the one the Termux project supports.
                activity.startActivity(
                    Intent(Intent.ACTION_VIEW, Uri.parse("https://f-droid.org/packages/com.termux/"))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                )
                o.put("opened", "store")
            }
        } catch (_: Exception) {
            o.put("opened", "none")
        }
        invoke.resolve(o)
    }

    /** Android's own page for Termux: where All Files access and the rest live. */
    @Command
    fun settings(invoke: Invoke) {
        val o = JSObject()
        try {
            activity.startActivity(
                Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$TERMUX"))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            )
            o.put("opened", true)
        } catch (_: Exception) {
            o.put("opened", false)
        }
        invoke.resolve(o)
    }

    /** Asks Termux to run one command. Termux decides whether it accepts (allow-external-apps). */
    @Command
    fun run(invoke: Invoke) {
        val a: TermuxRunArgs = invoke.parseArgs(TermuxRunArgs::class.java)
        if (!installed()) {
            invoke.reject("termux-missing")
            return
        }
        if (!allowed()) {
            invoke.reject("termux-permission")
            return
        }
        if (a.command.isBlank()) {
            invoke.reject("empty")
            return
        }
        val i = Intent().apply {
            component = ComponentName(TERMUX, SERVICE)
            action = RUN_COMMAND
            putExtra("com.termux.RUN_COMMAND_PATH", a.command)
            putExtra("com.termux.RUN_COMMAND_ARGUMENTS", a.args.toTypedArray())
            if (a.workdir.isNotBlank()) putExtra("com.termux.RUN_COMMAND_WORKDIR", a.workdir)
            putExtra("com.termux.RUN_COMMAND_BACKGROUND", a.background)
            putExtra("com.termux.RUN_COMMAND_SESSION_ACTION", "0")
        }
        try {
            activity.startService(i)
        } catch (e: Exception) {
            invoke.reject("termux-refused")
            return
        }
        val o = JSObject()
        o.put("sent", true)
        invoke.resolve(o)
    }

    /** What he has installed in Termux, so the app knows which jobs it can actually do. */
    @Command
    fun tools(invoke: Invoke) {
        val o = JSObject()
        o.put("checked", false) // filling this needs a command's answer, which arrives in Termux, not here
        invoke.resolve(o)
    }
}
