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

    /** Pilot's window counts: with Pilot on, the orb needs no permission of its own. */
    private fun allowed(): Boolean = OrbService.canDraw(ctx) || PilotService.on != null

    @Command
    fun status(invoke: Invoke) {
        val o = JSObject()
        o.put("canDraw", allowed())
        o.put("running", OrbService.running || PilotService.on != null)
        o.put("state", OrbService.currentState)
        o.put("route", if (PilotService.on != null) "pilot" else "overlay")
        invoke.resolve(o)
    }

    /** Opens Android's own "appear on top" screen for عتريس. Android owns that switch, not us. */
    @Command
    fun ask(invoke: Invoke) {
        if (!allowed()) {
            try {
                activity.startActivity(
                    Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${activity.packageName}"))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                )
            } catch (_: Exception) {
            }
        }
        val o = JSObject()
        o.put("canDraw", allowed())
        invoke.resolve(o)
    }

    @Command
    fun show(invoke: Invoke) {
        val o = JSObject()
        if (!allowed()) {
            o.put("shown", false)
            o.put("reason", "permission")
            invoke.resolve(o)
            return
        }
        // Pilot's window when Pilot is on, otherwise our own over other apps.
        PilotService.on?.orbShow() ?: OrbService.start(ctx)
        o.put("shown", true)
        invoke.resolve(o)
    }

    @Command
    fun hide(invoke: Invoke) {
        PilotService.on?.orbHide()
        OrbService.stop(ctx)
        val o = JSObject()
        o.put("shown", false)
        invoke.resolve(o)
    }

    @Command
    fun setState(invoke: Invoke) {
        val args: OrbStateArgs = invoke.parseArgs(OrbStateArgs::class.java)
        PilotService.on?.orbState(args.state) ?: OrbService.setState(ctx, args.state)
        invoke.resolve()
    }

    @Command
    fun setLevel(invoke: Invoke) {
        val args: OrbLevelArgs = invoke.parseArgs(OrbLevelArgs::class.java)
        val level = args.level.toFloat()
        PilotService.on?.orbLevel(level) ?: OrbService.setLevel(ctx, level)
        invoke.resolve()
    }
}
