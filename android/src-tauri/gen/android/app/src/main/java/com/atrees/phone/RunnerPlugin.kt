package com.atrees.phone

import android.content.Context
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.File

@InvokeArg
class RunnerArgs {
    var command: String = ""
}

@InvokeArg
class RunnerInstallArgs {
    var packages: String = ""
}

/**
 * The command runner: he gives a command, it runs in Termux exactly as given, and the app reads
 * back the real output and the exit code. Nothing is picked here, nothing is chained, and
 * nothing runs that he did not type or say.
 *
 * The output comes back through a file the two apps share: Termux writes it, the app reads it.
 * That is the only channel Android gives an unrooted app to see another app's terminal output.
 */
@TauriPlugin
class RunnerPlugin(private val activity: android.app.Activity) : Plugin(activity) {
    companion object {
        private const val BASH = "/data/data/com.termux/files/usr/bin/bash"
        private const val MARK = "__ATREES_EXIT:"

        /**
         * Where both apps can write. The app's own external folder needs no permission from
         * Android; Termux can write to it once it has All Files access (termux-setup-storage).
         */
        fun outFile(activity: android.app.Activity): File {
            val dir = activity.getExternalFilesDir(null) ?: activity.filesDir
            val atrees = File(dir, "run")
            if (!atrees.exists()) atrees.mkdirs()
            return File(atrees, "last.txt")
        }
    }

    private fun run(command: String): Boolean {
        val out = outFile(activity)
        out.delete()
        // The command is his, verbatim. Only the redirection and the exit mark are ours.
        val wrapped = "$command > '${out.absolutePath}' 2>&1; echo \"$MARK\$?\" >> '${out.absolutePath}'"
        // Visible: Termux opens on the session and he watches his command run there.
        return TermuxBridge.run(activity, BASH, arrayOf("-lc", wrapped), visible = true)
    }

    @Command
    fun run(invoke: Invoke) {
        val a: RunnerArgs = invoke.parseArgs(RunnerArgs::class.java)
        if (a.command.isBlank()) {
            invoke.reject("empty")
            return
        }
        // The same two doors the Termux card checks: without them Termux never sees the command.
        val pm = activity.packageManager
        if (runCatching { pm.getPackageInfo(TermuxPlugin.TERMUX, 0) }.isFailure) return invoke.reject("termux-missing")
        if (activity.checkSelfPermission(TermuxPlugin.PERMISSION) != android.content.pm.PackageManager.PERMISSION_GRANTED) return invoke.reject("termux-permission")
        val out = outFile(activity)
        out.delete()
        if (!run(a.command)) return invoke.reject("termux-refused")
        // Termux answers nothing when it ignores a command (allow-external-apps off), and then the
        // command never runs. The file the shell opens first is the only proof it started, so
        // without it this says so instead of telling him the command is on its way.
        var waited = 0
        while (waited < 6_000 && !out.exists()) {
            Thread.sleep(150)
            waited += 150
        }
        if (!out.exists()) return invoke.reject("termux-silent")
        invoke.resolve(JSObject().apply {
            put("sent", true)
            put("path", out.absolutePath)
        })
    }

    /** What the command wrote, and how it ended. Read until the exit mark appears. */
    @Command
    fun output(invoke: Invoke) {
        val f = outFile(activity)
        val o = JSObject()
        if (!f.exists()) {
            o.put("done", false)
            o.put("text", "")
            invoke.resolve(o)
            return
        }
        val text = try { f.readText() } catch (_: Exception) { "" }
        val at = text.lastIndexOf(MARK)
        if (at < 0) {
            o.put("done", false)
            o.put("text", text.takeLast(20000))
            invoke.resolve(o)
            return
        }
        val code = text.substring(at + MARK.length).trim().takeWhile { it.isDigit() || it == '-' }
        o.put("done", true)
        o.put("exit", code.toIntOrNull() ?: -1)
        o.put("text", text.substring(0, at).takeLast(20000))
        invoke.resolve(o)
    }

    /** Installs the packages he named, and only when he says so. */
    @Command
    fun install(invoke: Invoke) {
        val a: RunnerInstallArgs = invoke.parseArgs(RunnerInstallArgs::class.java)
        val pkgs = a.packages.split(' ', ',')
            .map { it.trim() }
            .filter { it.matches(Regex("^[a-z0-9][a-z0-9+._-]*$")) }
        if (pkgs.isEmpty()) {
            invoke.reject("bad-package")
            return
        }
        val o = JSObject()
        o.put("sent", run("pkg install -y ${pkgs.joinToString(" ")}"))
        invoke.resolve(o)
    }
}
