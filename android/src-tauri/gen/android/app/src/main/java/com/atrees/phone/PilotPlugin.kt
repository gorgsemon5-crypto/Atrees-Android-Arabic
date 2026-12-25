package com.atrees.phone

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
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
class CloseArgs {
    var text: String = ""
    var arabic: Boolean = false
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
    /**
     * Is a service of ours switched on in Android's list? By package, not by class name: the
     * rename left the class as PilotService, and any other name still counts as ours.
     */
    private fun enabledBySystem(): Boolean = try {
        val am = activity.getSystemService(Context.ACCESSIBILITY_SERVICE) as android.view.accessibility.AccessibilityManager
        am.getEnabledAccessibilityServiceList(android.accessibilityservice.AccessibilityServiceInfo.FEEDBACK_ALL_MASK)
            .any { it.resolveInfo.serviceInfo.packageName == activity.packageName }
    } catch (_: Exception) {
        false
    }

    /** off: never switched on. stale: switched on in Android's list but not bound to us yet. */
    private fun stateName(): String = when {
        Build.VERSION.SDK_INT < Build.VERSION_CODES.R -> "old"
        PilotService.on != null -> "ready"
        enabledBySystem() -> "stale"
        else -> "off"
    }

    @Command
    fun state(invoke: Invoke) {
        invoke.resolve(
            JSObject().apply {
                put("state", stateName())
                // The same answer in pieces, so a report can say which half is wrong.
                put("enabled", enabledBySystem())
                put("bound", PilotService.on != null)
            },
        )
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
        // "stale" is not "off": the switch is on and Android has not bound the service yet, which
        // is what happens after an update. Telling him to turn on what is already on is a lie.
        val service = PilotService.on ?: return invoke.reject(if (enabledBySystem()) "stale" else "off")
        val routes = args.routes.filter { val u = Uri.parse(it.url); u.scheme == "https" && u.authority in CLOUDS && u.path?.endsWith("/chat/completions") == true }
            .map { PilotRoute(it.url, it.key, JSONObject(it.body)) }
        if (routes.isEmpty() || args.request.isBlank()) return invoke.reject("no AI")
        work.execute { invoke.resolve(JSObject().apply { put("said", service.fly(args.request, routes)) }) }
    }

    /** «خد سكرين شوت»: the accessibility service captures it; the path comes back to the page. */
    @Command
    fun shot(invoke: Invoke) {
        val service = PilotService.on ?: return invoke.reject(if (enabledBySystem()) "stale" else "off")
        work.execute {
            val taken = service.shot()
            if (taken.path == null) invoke.reject(taken.why.ifEmpty { "failed" })
            else invoke.resolve(JSObject().apply { put("path", taken.path) })
        }
    }

    /** «اقفل التطبيق كذا»: home, then closed. Says which app, or that it found none by that name. */
    @Command
    fun closeapp(invoke: Invoke) {
        val args = invoke.parseArgs(CloseArgs::class.java)
        val service = PilotService.on ?: return invoke.reject(if (enabledBySystem()) "stale" else "off")
        val wanted = args.text.trim()
        if (wanted.isEmpty()) return invoke.reject("noapp")
        work.execute {
            val found = find(wanted)
            if (found == null) return@execute invoke.reject("noapp")
            val (label, pkg) = found
            if (pkg == activity.packageName) return@execute invoke.reject("self")
            val done = service.closeApp(pkg)
            val arabic = args.arabic
            val said = when {
                done == "noapp" -> if (arabic) "مقدرتش أفتح $label عشان أقفله." else "I couldn't open $label to close it."
                done == "still" -> if (arabic) "خرجت من $label، بس لسه شغال في الخلفية." else "I left $label, but it is still running in the background."
                arabic -> "قفلت $label."
                else -> "Closed $label."
            }
            invoke.resolve(JSObject().apply { put("said", said) })
        }
    }

    /** The installed app whose name he said, folded the same way the open command folds it. */
    private fun find(said: String): Pair<String, String>? {
        val wanted = AppNames.fold(said)
        if (wanted.isEmpty()) return null
        val pm = activity.packageManager
        val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        for (info in pm.queryIntentActivities(launcher, 0)) {
            val pkg = info.activityInfo.packageName
            val label = info.loadLabel(pm).toString()
            if (AppNames.fold(label) == wanted || pkg == wanted) return label to pkg
        }
        // The aliases cover the names whose Arabic and label disagree.
        AppNames.ALIASES[wanted]?.let { pkg ->
            return (try { activity.packageManager.getApplicationLabel(activity.packageManager.getApplicationInfo(pkg, 0)).toString() } catch (_: Exception) { pkg }) to pkg
        }
        return null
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
