package com.atrees.phone

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class OrbStateArgs {
    var state: String = "idle"
}

@InvokeArg
class OrbLevelArgs {
    var level: Double = 0.0
}

/**
 * The orb, from the app's side: whether Android lets us draw over other apps, the switch that
 * asks him for it, and the state the app pushes while it listens and answers.
 */
@TauriPlugin
class OrbPlugin(private val activity: android.app.Activity) : Plugin(activity) {
    private val ctx get() = activity.applicationContext

    @Command
    fun status(invoke: Invoke) {
        val o = JSObject()
        o.put("canDraw", OrbService.canDraw(ctx))
        o.put("running", OrbService.running)
        o.put("state", OrbService.currentState)
        invoke.resolve(o)
    }

    /** Opens Android's own "appear on top" screen for عتريس. Android owns that switch, not us. */
    @Command
    fun ask(invoke: Invoke) {
        if (!OrbService.canDraw(ctx)) {
            try {
                activity.startActivity(
                    Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${activity.packageName}"))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                )
            } catch (_: Exception) {
            }
        }
        val o = JSObject()
        o.put("canDraw", OrbService.canDraw(ctx))
        invoke.resolve(o)
    }

    @Command
    fun show(invoke: Invoke) {
        val o = JSObject()
        if (!OrbService.canDraw(ctx)) {
            o.put("shown", false)
            o.put("reason", "permission")
            invoke.resolve(o)
            return
        }
        OrbService.start(ctx)
        o.put("shown", true)
        invoke.resolve(o)
    }

    @Command
    fun hide(invoke: Invoke) {
        OrbService.stop(ctx)
        val o = JSObject()
        o.put("shown", false)
        invoke.resolve(o)
    }

    @Command
    fun setState(invoke: Invoke) {
        val args: OrbStateArgs = invoke.parseArgs(OrbStateArgs::class.java)
        OrbService.setState(ctx, args.state)
        invoke.resolve()
    }

    @Command
    fun setLevel(invoke: Invoke) {
        val args: OrbLevelArgs = invoke.parseArgs(OrbLevelArgs::class.java)
        OrbService.setLevel(ctx, args.level.toFloat())
        invoke.resolve()
    }
}
