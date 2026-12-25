package com.atrees.phone

import android.content.Context
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import org.json.JSONArray
import org.json.JSONObject

@InvokeArg
class TargetArgs {
    var host: String = ""
    var owned: Boolean = false
}

@InvokeArg
class SecurityRunArgs {
    var tool: String = ""
    var host: String = ""
    var path: String = ""
}

/**
 * Security work on the domains he has declared his own.
 *
 * The gate lives here, in the app, not in the screen: a host is usable only after he adds it
 * and says it is his, and only then is a command built and handed to Termux. The command is
 * assembled on this side from a fixed template with the host as a single validated argument,
 * so nothing typed anywhere can point it at another machine. Every run is written to a log he
 * can read.
 *
 * Tools come from Termux: the app ships none of them and installs nothing by itself.
 */
@TauriPlugin
class SecurityPlugin(private val activity: android.app.Activity) : Plugin(activity) {
    companion object {
        private const val PREFS = "atrees_security"
        private const val TARGETS = "targets"
        private const val LOG = "log"
        private val HOST = Regex("^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$")
        private const val BASH = "/data/data/com.termux/files/usr/bin/bash"

        /** The tools, and the command each one runs. The host is inserted, never typed by a model. */
        private fun command(tool: String, host: String, path: String): String? = when (tool) {
            "nmap" -> "nmap -Pn -T4 -sV --top-ports 200 $host"
            "nikto" -> "nikto -h https://$host -maxtime 180"
            "nuclei" -> "nuclei -u https://$host -severity critical,high,medium -silent"
            "ffuf" -> "ffuf -u https://$host/FUZZ -w ~/wordlists/common.txt -mc 200,301,302,403 -s"
            "sqlmap" -> "sqlmap -u https://$host/${path.ifBlank { "" }} --batch --level 1 --risk 1 --crawl=1"
            "tls" -> "echo | openssl s_client -connect $host:443 -servername $host 2>/dev/null | openssl x509 -noout -subject -dates"
            "headers" -> "curl -sI https://$host"
            else -> null
        }
    }

    private val prefs get() = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun targets(): MutableSet<String> = (prefs.getStringSet(TARGETS, emptySet()) ?: emptySet()).toMutableSet()

    @Command
    fun list(invoke: Invoke) {
        val o = JSObject()
        val arr = JSArray()
        for (t in targets().sorted()) arr.put(t)
        o.put("targets", arr)
        o.put("log", JSONArray(prefs.getString(LOG, "[]") ?: "[]"))
        invoke.resolve(o)
    }

    /** Adding a host is the authorization: he says it is his, and only then can anything touch it. */
    @Command
    fun add(invoke: Invoke) {
        val a: TargetArgs = invoke.parseArgs(TargetArgs::class.java)
        val host = a.host.trim().lowercase().removePrefix("https://").removePrefix("http://").trimEnd('/')
        if (!HOST.matches(host)) {
            invoke.reject("bad-host")
            return
        }
        if (!a.owned) {
            invoke.reject("not-owned")
            return
        }
        val t = targets()
        t.add(host)
        prefs.edit().putStringSet(TARGETS, t).apply()
        val o = JSObject()
        o.put("added", host)
        invoke.resolve(o)
    }

    @Command
    fun remove(invoke: Invoke) {
        val a: TargetArgs = invoke.parseArgs(TargetArgs::class.java)
        val t = targets()
        t.remove(a.host.trim().lowercase())
        prefs.edit().putStringSet(TARGETS, t).apply()
        invoke.resolve()
    }

    @Command
    fun run(invoke: Invoke) {
        val a: SecurityRunArgs = invoke.parseArgs(SecurityRunArgs::class.java)
        val host = a.host.trim().lowercase()
        if (!HOST.matches(host) || host !in targets()) {
            invoke.reject("not-authorized")
            return
        }
        val cmd = command(a.tool, host, a.path.trim().replace(Regex("[^A-Za-z0-9._/?=&%-]"), ""))
        if (cmd == null) {
            invoke.reject("unknown-tool")
            return
        }
        val sent = try {
            TermuxBridge.run(activity, BASH, arrayOf("-c", "$cmd 2>&1 | tee -a ~/atrees-security.log"))
        } catch (_: Exception) {
            false
        }
        if (!sent) {
            invoke.reject("termux")
            return
        }
        val entry = JSONObject()
            .put("tool", a.tool)
            .put("host", host)
            .put("command", cmd)
            .put("at", System.currentTimeMillis())
        val log = JSONArray(prefs.getString(LOG, "[]") ?: "[]")
        log.put(entry)
        prefs.edit().putString(LOG, log.toString()).apply()
        val o = JSObject()
        o.put("sent", true)
        o.put("command", cmd)
        invoke.resolve(o)
    }
}
