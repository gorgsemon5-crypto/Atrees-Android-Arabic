package com.atrees.phone

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.util.concurrent.Executors
import org.json.JSONObject

@InvokeArg
class RouteArgs {
    var url: String = ""
    var key: String = ""
    var body: String = ""
}

@InvokeArg
class FlyArgs {
    var request: String = ""
    var routes: Array<RouteArgs> = emptyArray()
}

/** Hands the app's requests to PilotService, which Android runs once the user allows it. */
@TauriPlugin
class PilotPlugin(private val activity: Activity) : Plugin(activity) {
    private val work = Executors.newSingleThreadExecutor()

    /**
     * ready: Android is handing us the screen. stale: the switch in Android's settings is still
     * on but the service is not bound - what happens after every app update, and the app has to
     * say so and offer the way back instead of telling him to go and toggle it himself.
     * off: never allowed. old: Android too old for this.
     */
    @Command
    fun state(invoke: Invoke) {
        val enabled = try {
            val am = activity.getSystemService(Context.ACCESSIBILITY_SERVICE) as android.view.accessibility.AccessibilityManager
            am.getEnabledAccessibilityServiceList(android.accessibilityservice.AccessibilityServiceInfo.FEEDBACK_ALL_MASK)
                .any { it.resolveInfo.serviceInfo.packageName == activity.packageName }
        } catch (_: Exception) {
            false
        }
        val state = when {
            Build.VERSION.SDK_INT < Build.VERSION_CODES.R -> "old"
            PilotService.on != null -> "ready"
            enabled -> "stale"
            else -> "off"
        }
        invoke.resolve(JSObject().apply { put("state", state) })
    }

    /** Android's own Accessibility page: only the user can switch Pilot on there. */
    @Command
    fun allow(invoke: Invoke) {
        activity.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        invoke.resolve()
    }

    @Command
    fun fly(invoke: Invoke) {
        val args = invoke.parseArgs(FlyArgs::class.java)
        val service = PilotService.on ?: return invoke.reject("off")
        val routes = args.routes.filter { val u = Uri.parse(it.url); u.scheme == "https" && u.authority in CLOUDS && u.path?.endsWith("/chat/completions") == true }
            .map { PilotRoute(it.url, it.key, JSONObject(it.body)) }
        if (routes.isEmpty() || args.request.isBlank()) return invoke.reject("no AI")
        work.execute { invoke.resolve(JSObject().apply { put("said", service.fly(args.request, routes)) }) }
    }

    @Command
    fun halt(invoke: Invoke) {
        PilotService.on?.halt("You stopped me.")
        invoke.resolve()
    }

    private companion object {
        val CLOUDS = setOf("integrate.api.nvidia.com", "openrouter.ai", "generativelanguage.googleapis.com", "api.anthropic.com", "api.openai.com", "api.z.ai")
    }
}
