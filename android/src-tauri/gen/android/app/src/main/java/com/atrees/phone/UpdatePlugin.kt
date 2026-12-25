package com.atrees.phone

import android.app.Activity
import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.database.Cursor
import android.net.Uri
import android.os.Build
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Channel
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.File
import java.io.IOException
import java.security.DigestInputStream
import java.security.MessageDigest
import java.util.concurrent.Executors

@InvokeArg
class PatchArgs {
    var url: String = ""
    var sha256: String = ""
    var mb: Long = 0
    lateinit var onData: Channel
}

@InvokeArg
class UpdateArgs {
    var url: String = ""
    var sha256: String = ""
    var mb: Long = 0
    lateinit var onData: Channel
}

/**
 * Ultron's own updates (frontend/src/lib/update.ts finds them): downloads the app from this project's
 * releases on GitHub, and hands it to Android's installer, which asks you. Android itself refuses an
 * update that isn't signed with the key of the app you have.
 */
@TauriPlugin
class UpdatePlugin(private val activity: Activity) : Plugin(activity) {
    private val work = Executors.newSingleThreadExecutor()
    private val downloads = activity.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
    private val file get() = File(activity.cacheDir, "update/Atrees.apk") // private: no other app can change it
    /** The APK this app was installed from: the base a patch is applied to. Absent on an old install. */
    private val base get() = File(activity.filesDir, "update-base.apk")

    /** The version you have, the kinds of phone chip it runs on, and the version waiting to be installed. */
    @Command
    fun state(invoke: Invoke) {
        val mine = activity.packageManager.getPackageInfo(activity.packageName, 0)
        val waiting = newer(file, mine)
        if (waiting == null) file.delete() // installed already, or half a file
        invoke.resolve(JSObject().apply {
            put("version", mine.versionName)
            put("abis", JSArray().apply { Build.SUPPORTED_ABIS.forEach { put(it) } })
            put("ready", waiting?.versionName ?: "")
        })
    }

    @Command
    fun get(invoke: Invoke) {
        val a = invoke.parseArgs(UpdateArgs::class.java)
        if (!UpdateRules.allowed(a.url, a.sha256)) return invoke.reject("الملف ده مش تحديث عتريس.")
        work.execute {
            val part = File(activity.cacheDir, "update/Atrees.part")
            try {
                val id = fetch(a.url, a.mb) { percent -> a.onData.send(JSObject().apply { put("percent", percent) }) }
                // Checked in the private copy, so nothing can change it afterwards.
                val sha = MessageDigest.getInstance("SHA-256")
                part.parentFile?.mkdirs()
                DigestInputStream(ParcelFileDescriptor.AutoCloseInputStream(downloads.openDownloadedFile(id)), sha).use { from ->
                    part.outputStream().use { from.copyTo(it) }
                }
                downloads.remove(id)
                val mine = activity.packageManager.getPackageInfo(activity.packageName, 0)
                if (sha.digest().joinToString("") { "%02x".format(it) } != a.sha256 || newer(part, mine) == null || !part.renameTo(file)) {
                    return@execute invoke.reject("الملف اتحمّل ناقص. جرب تاني.")
                }
                invoke.resolve()
            } catch (_: PhoneFull) {
                invoke.reject("مساحة الموبايل قربت تخلص. فضّي شوية وجرب تاني.")
            } catch (_: Exception) {
                invoke.reject("التحميل وقف. اتأكد من النت وجرب تاني.")
            } finally {
                part.delete()
            }
        }
    }

    private class PhoneFull : IOException()

    /**
     * Android's own DownloadManager fetches it: since Android 15 an app you leave loses its internet after
     * a few seconds. It goes on when Ultron is closed too, and "Install now" picks it up again.
     */
    private fun fetch(url: String, mb: Long, onPercent: (Int) -> Unit): Long {
        var id = -1L
        downloads.query(DownloadManager.Query()).use { q -> // only Ultron's own; the AI model is one of them
            while (q.moveToNext()) {
                val from = q.getString(q.getColumnIndexOrThrow(DownloadManager.COLUMN_URI))
                val status = q.num(DownloadManager.COLUMN_STATUS).toInt()
                val good = status != DownloadManager.STATUS_FAILED && status != DownloadManager.STATUS_PAUSED
                if (from == url && good && id < 0) id = q.num(DownloadManager.COLUMN_ID)
                else if (UpdateRules.ours(from)) downloads.remove(q.num(DownloadManager.COLUMN_ID))
            }
        }
        if (id < 0) {
            // Room for the download, our checked copy and the installed app.
            if (activity.cacheDir.usableSpace < mb * 3_000_000) throw PhoneFull()
            id = downloads.enqueue(
                DownloadManager.Request(Uri.parse(url)).setTitle("Atrees update").setDestinationInExternalFilesDir(activity, null, "update.apk"),
            )
        }
        var last = -1L
        var still = 0L // milliseconds without a new byte. One look counts 2 s at most: Android may pause Ultron in between
        var looked = SystemClock.elapsedRealtime()
        while (true) {
            downloads.query(DownloadManager.Query().setFilterById(id)).use { q ->
                if (!q.moveToFirst()) throw IOException("cancelled")
                val done = q.num(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)
                val size = q.num(DownloadManager.COLUMN_TOTAL_SIZE_BYTES)
                val status = q.num(DownloadManager.COLUMN_STATUS).toInt()
                val full = status == DownloadManager.STATUS_FAILED && q.num(DownloadManager.COLUMN_REASON).toInt() == DownloadManager.ERROR_INSUFFICIENT_SPACE
                if (full) { downloads.remove(id); throw PhoneFull() }
                if (status == DownloadManager.STATUS_FAILED || maxOf(size, done) > UpdateRules.MAX) { downloads.remove(id); throw IOException("failed") }
                if (size > 0 && done != last) onPercent((done * 100 / size).toInt())
                if (status == DownloadManager.STATUS_SUCCESSFUL) return id
                val now = SystemClock.elapsedRealtime()
                still = if (done != last) 0 else still + minOf(now - looked, 2000)
                looked = now
                last = done
            }
            if (still > 25_000) throw IOException("no internet")
            Thread.sleep(500)
        }
    }

    private fun Cursor.num(column: String) = getLong(getColumnIndexOrThrow(column))

    /**
     * The same update, from a patch: a few megabytes instead of the whole file. Only used when the
     * app kept the APK it was installed from and the release published a patch for exactly that
     * version. Anything unexpected rejects, and the caller downloads the full file instead.
     */
    @Command
    fun patch(invoke: Invoke) {
        val a = invoke.parseArgs(PatchArgs::class.java)
        if (!UpdateRules.allowedPatch(a.url, a.sha256)) return invoke.reject("الملف ده مش تحديث عتريس.")
        work.execute {
            val part = File(activity.cacheDir, "update/patch.part")
            val out = File(activity.cacheDir, "update/Atrees.patched")
            try {
                val mine = activity.packageManager.getPackageInfo(activity.packageName, 0)
                // The base has to be the build he is running, or the result would be a mix of two.
                val base = baseNow(mine) ?: return@execute invoke.reject("مفيش نسخة أساسية للباتش.")
                val id = fetch(a.url, a.mb) { percent -> a.onData.send(JSObject().apply { put("percent", percent) }) }
                part.parentFile?.mkdirs()
                DigestInputStream(ParcelFileDescriptor.AutoCloseInputStream(downloads.openDownloadedFile(id)), MessageDigest.getInstance("SHA-256")).use { input ->
                    part.outputStream().use { input.copyTo(it) }
                }
                downloads.remove(id)
                out.delete()
                Patcher.apply(base, part, out)
                // The result must be the published file, and it must be a newer Atrees.
                if (Patcher.hex(Patcher.sha256(out)) != a.sha256 || newer(out, mine) == null) {
                    out.delete()
                    return@execute invoke.reject("الباتش مش مطابق.")
                }
                file.delete()
                if (!out.renameTo(file)) return@execute invoke.reject("مش قادر أكتب التحديث.")
                invoke.resolve()
            } catch (_: PhoneFull) {
                invoke.reject("مساحة الموبايل قربت تخلص. فضّي شوية وجرب تاني.")
            } catch (_: Exception) {
                invoke.reject("الباتش مش نافع.")
            } finally {
                part.delete()
                out.delete()
            }
        }
    }

    /**
     * The APK he is running, copied into private storage: the file a patch is applied to. It is
     * taken from the system - the installed package's own sourceDir - not from our downloads, so
     * a build he installed by hand works exactly like one the updater fetched. Refreshed whenever
     * it is not the version he is running, which is every time the app has just updated.
     */
    private fun baseNow(mine: PackageInfo): File? {
        val kept = if (base.exists()) activity.packageManager.getPackageArchiveInfo(base.path, 0) else null
        if (kept != null && kept.versionName == mine.versionName &&
            PackageInfoCompat.getLongVersionCode(kept) == PackageInfoCompat.getLongVersionCode(mine)
        ) return base
        val from = activity.applicationInfo.sourceDir?.let { File(it) } ?: return null
        if (!from.exists() || !from.canRead()) return null
        val part = File(base.parentFile, "update-base.part")
        return try {
            base.parentFile?.mkdirs()
            from.inputStream().use { i -> part.outputStream().use { o -> i.copyTo(o) } }
            if (part.length() != from.length()) {
                part.delete()
                null
            } else {
                base.delete()
                if (part.renameTo(base)) base else { part.delete(); null }
            }
        } catch (_: Exception) {
            part.delete()
            null
        }
    }

    /** Android shows its own install screen. The first time, it asks to allow installs from Ultron. */
    @Command
    fun install(invoke: Invoke) {
        if (newer(file, activity.packageManager.getPackageInfo(activity.packageName, 0)) == null) return invoke.reject("نزّل التحديث تاني.")
        try {
            activity.startActivity(
                Intent(Intent.ACTION_VIEW)
                    .setDataAndType(FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", file), "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK),
            )
            invoke.resolve()
        } catch (_: Exception) {
            invoke.reject("الموبايل مفتحش شاشة التثبيت.")
        }
    }

    /**
     * The app in that file, if it is a newer Atrees. The build number decides; when two builds
     * carry the same one - which is what happened while the number stayed at 1 - the version
     * name decides instead, so an update is never refused for being "the same version".
     */
    private fun newer(apk: File, mine: PackageInfo): PackageInfo? {
        val there: PackageInfo = (if (apk.exists()) activity.packageManager.getPackageArchiveInfo(apk.path, 0) else null) ?: return null
        if (there.packageName != mine.packageName) return null
        val a = PackageInfoCompat.getLongVersionCode(there)
        val b = PackageInfoCompat.getLongVersionCode(mine)
        if (a != b) return if (a > b) there else null
        val theirs = (there.versionName ?: "").split('.').mapNotNull { it.toIntOrNull() }
        val ours = (mine.versionName ?: "").split('.').mapNotNull { it.toIntOrNull() }
        for (i in 0 until maxOf(theirs.size, ours.size)) {
            val x = theirs.getOrElse(i) { 0 }
            val y = ours.getOrElse(i) { 0 }
            if (x != y) return if (x > y) there else null
        }
        return null
    }
}

object UpdateRules {
    const val MAX = 300_000_000L
    // This fork's own releases, by its own name. It pointed at the upstream project's
    // releases, which is why the in-app update rejected every build we published.
    private val FROM = Regex("https://github\\.com/gorgsemon5-crypto/Atrees-Android-Arabic/releases/download/android-v[0-9A-Za-z.-]+/Atrees-[0-9A-Za-z.-]+-arm64\\.apk")

    fun ours(url: String) = FROM.matches(url)

    /** Only this project's own Android releases, and only with the fingerprint GitHub gives for the file. */
    fun allowed(url: String, sha256: String) = ours(url) && Regex("[0-9a-f]{64}").matches(sha256)

    /** A patch from this project's releases, named for the two versions it joins. */
    private val PATCH = Regex("https://github\\.com/gorgsemon5-crypto/Atrees-Android-Arabic/releases/download/android-v[0-9A-Za-z.-]+/patch-[0-9A-Za-z.-]+-to-[0-9A-Za-z.-]+\\.bin")

    fun allowedPatch(url: String, sha256: String) = PATCH.matches(url) && Regex("[0-9a-f]{64}").matches(sha256)
}
