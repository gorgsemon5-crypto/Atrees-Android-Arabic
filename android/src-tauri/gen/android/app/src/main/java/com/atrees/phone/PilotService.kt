package com.atrees.phone

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.annotation.SuppressLint
import android.app.KeyguardManager
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.Rect
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.view.Display
import android.view.Gravity
import android.view.KeyEvent
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.accessibilityservice.AccessibilityService.ScreenshotResult
import android.accessibilityservice.AccessibilityService.TakeScreenshotCallback
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.SynchronousQueue
import java.util.concurrent.TimeUnit
import org.json.JSONArray
import org.json.JSONObject

/** An AI to ask: the address, key and settings the app already uses for chat. */
class PilotRoute(val url: String, val key: String, val body: JSONObject)

/**
 * Pilot on the phone: reads the screen as a numbered list, asks the AI for the next steps, does them.
 * Android starts this only after you switch Ultron on under Settings > Accessibility, and it does
 * nothing until the app hands it a request. Risky taps wait for your Yes on Ultron's own bar.
 * Stop: the STOP button, or Volume Down twice.
 *
 * Reading the windows and falling back from a click to a tap follow OpenPhoneUse
 * (MIT, Copyright (c) 2026 joungminsung, github.com/joungminsung/OpenPhoneUse): see android/CREDITS.md.
 */
class PilotService : AccessibilityService() {
    private class Item(val node: AccessibilityNodeInfo, val label: String, val pkg: String)
    private class Screen(val pkg: String, val text: String, val items: List<Item>)
    private class Stopped(why: String) : Exception(why)
    /** The picture a screenshot saved, or why it could not be taken. */
    class Shot(val path: String?, val why: String)

    private val main = Handler(Looper.getMainLooper())
    @Volatile private var lastEvent = 0L
    @Volatile private var stopped = ""
    private val calls: MutableSet<HttpURLConnection> = ConcurrentHashMap.newKeySet() // the AIs being asked now
    @Volatile private var refused = 0
    @Volatile private var running = false
    private var volumeAt = 0L
    private var bar: LinearLayout? = null
    private val answers = SynchronousQueue<Boolean>()

    override fun onServiceConnected() { on = this }
    override fun onUnbind(intent: Intent?): Boolean { on = null; halt("عتريس اتقفل من إعدادات الوصول."); return super.onUnbind(intent) }
    override fun onInterrupt() = halt("أندرويد وقفني.")
    override fun onAccessibilityEvent(event: AccessibilityEvent?) { lastEvent = SystemClock.uptimeMillis() }

    override fun onKeyEvent(event: KeyEvent): Boolean {
        if (BuildConfig.DEBUG) android.util.Log.d("UltronPilot", "KEY ${event.keyCode} ${event.action} running=$running")
        if (running && event.action == KeyEvent.ACTION_DOWN && event.keyCode == KeyEvent.KEYCODE_VOLUME_DOWN && event.repeatCount == 0) {
            if (event.eventTime - volumeAt < 700) halt("دست على زر الصوت مرتين، فوقفت.")
            volumeAt = event.eventTime
        }
        return false // the volume still changes
    }

    fun halt(why: String) {
        if (!running) return
        stopped = why
        answers.offer(false)
        hangUp()
    }

    private fun hangUp() = calls.toList().forEach { c -> Thread { c.disconnect() }.start() }

    /** Does the request, off the main thread. Returns what to tell the user. */
    /**
     * «خد سكرين شوت»: Android 11 and later let the accessibility service capture the screen
     * without asking again. The picture lands in the app's own storage and is handed back by path.
     */
    @SuppressLint("NewApi")
    fun shot(): Shot {
        if (android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.R) return Shot(null, "old")
        val latch = java.util.concurrent.CountDownLatch(1)
        var saved: String? = null
        var why = ""
        takeScreenshot(Display.DEFAULT_DISPLAY, mainExecutor, object : TakeScreenshotCallback {
            override fun onSuccess(result: ScreenshotResult) {
                try {
                    // A hardware bitmap cannot be written into a PNG, so the pixels are copied
                    // into a plain one first. Without that copy there is no picture at all.
                    val buffer = Bitmap.wrapHardwareBuffer(result.hardwareBuffer, result.colorSpace)
                    val picture = buffer?.copy(Bitmap.Config.ARGB_8888, false)
                    if (picture == null) why = "failed" else {
                        val name = "Atrees-" + System.currentTimeMillis() + ".png"
                        // Into his own pictures, so it is in the gallery where a screenshot belongs.
                        // Android 10 and later need no permission for the app's own images.
                        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
                            val values = android.content.ContentValues().apply {
                                put(android.provider.MediaStore.Images.Media.DISPLAY_NAME, name)
                                put(android.provider.MediaStore.Images.Media.MIME_TYPE, "image/png")
                                put(android.provider.MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Atrees")
                            }
                            val uri = contentResolver.insert(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                            if (uri != null) {
                                contentResolver.openOutputStream(uri)?.use { picture.compress(Bitmap.CompressFormat.PNG, 100, it) }
                                saved = "Pictures/Atrees/" + name
                            }
                        }
                        if (saved == null) {
                            val dir = File(filesDir, "shots").apply { mkdirs() }
                            val file = File(dir, name)
                            FileOutputStream(file).use { picture.compress(Bitmap.CompressFormat.PNG, 100, it) }
                            saved = file.absolutePath
                        }
                    }
                } catch (_: Exception) {
                    why = "failed" // no picture is an answer too: the caller says it did not work
                } finally {
                    result.hardwareBuffer.close()
                    latch.countDown()
                }
            }

            override fun onFailure(errorCode: Int) {
                // A protected screen and a service Android has not given the capability to are
                // two different problems, and only one of them is his to fix.
                why = when (errorCode) {
                    ERROR_TAKE_SCREENSHOT_SECURE_WINDOW -> "secure"
                    ERROR_TAKE_SCREENSHOT_INTERVAL_TIME_SHORT -> "short"
                    ERROR_TAKE_SCREENSHOT_NO_ACCESSIBILITY_ACCESS -> "access"
                    else -> "failed"
                }
                latch.countDown()
            }
        })
        if (!latch.await(6, TimeUnit.SECONDS)) why = "slow"
        return Shot(saved, if (saved == null) why.ifEmpty { "failed" } else "")
    }

    /**
     * «اقفل التطبيق»: closed the way a person closes it. Android 14 and later refuse to let one
     * app kill another's process, so the app is brought up and backed out of its own screens
     * until its last one is gone; on Android 13 and older it is also killed, which is what
     * actually stops it there. Returns "closed", "still" (it would not leave) or "noapp".
     */
    fun closeApp(pkg: String): String {
        val was = front()
        // Only an app that is on screen can be backed out of, so a background one is brought up
        // first - briefly - and then closed the same way.
        if (!showing(pkg)) {
            val launch = try { packageManager.getLaunchIntentForPackage(pkg) } catch (_: Exception) { null } ?: return "noapp"
            try {
                startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            } catch (_: Exception) {
                return "noapp"
            }
            SystemClock.sleep(800)
        }
        var backs = 0
        // A permission box or a "press back again" toast can sit over the app, so this asks
        // whether the app has a window at all, not only whether it is the one in front.
        while (backs < 6 && showing(pkg)) {
            performGlobalAction(GLOBAL_ACTION_BACK)
            backs++
            SystemClock.sleep(450)
        }
        val closed = !showing(pkg)
        try { // harmless where Android ignores it
            (getSystemService(android.content.Context.ACTIVITY_SERVICE) as android.app.ActivityManager).killBackgroundProcesses(pkg)
        } catch (_: Exception) {
        }
        // Back where he was, so the answer is in front of him: the app he asked from, or Atrees.
        val back = if (was.isNotEmpty() && was != pkg) was else packageName
        try { packageManager.getLaunchIntentForPackage(back)?.let { startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } } catch (_: Exception) {
        }
        return if (closed) "closed" else "still"
    }

    /** The app in front right now, or "" when it cannot be read. */
    private fun front(): String = try {
        val active = windows.firstOrNull { it.type == AccessibilityWindowInfo.TYPE_APPLICATION && it.isActive }
            ?: windows.firstOrNull { it.type == AccessibilityWindowInfo.TYPE_APPLICATION }
        active?.root?.packageName?.toString().orEmpty()
    } catch (_: Exception) {
        ""
    }

    /** Does that app have a window on the screen, even under a dialog? */
    private fun showing(pkg: String): Boolean = try {
        windows.any { it.type == AccessibilityWindowInfo.TYPE_APPLICATION && it.root?.packageName?.toString() == pkg }
    } catch (_: Exception) {
        false
    }

    fun fly(request: String, routes: List<PilotRoute>): String {
        synchronized(this) {
            if (running) return "I'm already driving. Press STOP first."
            running = true
            stopped = ""
        }
        val said = try { drive(request, routes.toMutableList()) } catch (e: Stopped) { e.message!! } catch (_: Exception) { "حصلت مشكلة فوقفت." }
        running = false
        show(said, null)
        main.postDelayed({ if (!running) hide() }, 8000)
        return said
    }

    private fun drive(request: String, routes: MutableList<PilotRoute>): String {
        val did = ArrayList<String>()
        var last = ""
        var same = 0
        var doubted = false
        // The app named first needs no AI to find it, and a slow one makes you wait.
        // Arabic names are matched the way the command path matches them, so «افتح يوتيوب»
        // takes the same road as "open youtube" instead of asking an AI.
        var opened = ""
        val installed = apps().map { AppNames.Hit(it.first, it.second) }
        PilotRules.firstApp(request, installed)?.let { hit ->
            show("بفتح ${hit.label}", listOf("إيقاف"))
            did.add("open \"${hit.label}\" -> ${open(hit.label, "")}")
            opened = hit.label
            settle()
        }
        // No AI configured at all: say so in Arabic and name what still works, instead of
        // blaming the AIs for a key he never put in.
        if (routes.isEmpty()) {
            return if (opened.isEmpty()) PilotRules.silent(PilotRules.NO_KEY)
            else "فتحت $opened. باقي الطلب محتاج مفتاح ذكاء اصطناعي: الإعدادات ← الذكاء الاصطناعي والمفاتيح."
        }
        repeat(ROUNDS) {
            show("بشوف الشاشة", listOf("إيقاف"))
            var screen = read()
            // Android hides some private screens (passwords, payments) from apps like this one.
            if (screen.items.isEmpty() && screen.pkg != packageName) // read() already looked three times
                // Nothing at all from the start: an app update can leave Android's switch on but dead.
                return if (did.isEmpty() && screen.pkg.isEmpty()) "أندرويد مش بيوريني شاشتك. ده بيحصل بعد أي تحديث للتطبيق. دوس على الزر اللي تحت عشان أرجّع الصلاحية، أو قفل «عتريس» من إعدادات الوصول وشغّله تاني."
                else "الشاشة دي أندرويد مخبيها عني (كلمة سر أو دفع). اعملها انت لو سمحت."
            show("بفكر", listOf("إيقاف"))
            val reply = ask(routes, "Request: $request\n\nDone so far:\n${did.takeLast(12).joinToString("\n").ifEmpty { "(nothing yet)" }}\n\nScreen now:\n${screen.text}")
            if (BuildConfig.DEBUG) android.util.Log.d("UltronPilot", "SCREEN\n${screen.text}\nREPLY\n$reply") // never in a release: screens hold personal text
            var acted = false
            for (line in PilotRules.commands(reply)) {
                val step = PilotRules.parse(line) ?: continue
                check()
                // Claimed right after acting: look at the result first.
                if (step.cmd == "done") {
                    if (acted) break
                    val missing = PilotRules.unproved(step.text, screen.text) ?: return step.text
                    if (doubted) return "${step.text.trimEnd('.')}. But I can't see $missing on the screen, so please check."
                    doubted = true
                    did.add("done -> NOT accepted: the screen doesn't show $missing. Read what it shows, and do it again if it's wrong")
                    acted = true
                    break
                }
                if (step.cmd == "open" && did.any { it.startsWith("${line.trim()} -> $NO_APP") }) return "مفيش تطبيق اسمه ${step.text} على الموبايل."
                // The same step on the same screen, three times: it isn't working.
                same = if (line.trim() + screen.text == last) same + 1 else 1
                last = line.trim() + screen.text
                if (same >= 3 && step.cmd == "open" && screen.pkg != packageName) return "${appName(screen.pkg)} is open, but I couldn't work out the next step, so I stopped."
                if (same >= 3 && did.last().endsWith(OPEN_ALREADY)) return "${step.text} is open. Tell me if there's more to do."
                if (same >= 3) return "جربت «${line.trim().take(40)}» تلات مرات ومفيش حاجة اتغيرت، فوقفت."
                show(line.trim().take(60), listOf("إيقاف"))
                val result = act(step, screen)
                did.add("${line.trim().take(120)} -> $result")
                acted = true
                settle()
                if (step.cmd == "type" || step.cmd == "wait") continue
                // A keypad keeps its buttons, so the AI's next tap still means the same one. Else: new screen, new numbers.
                val now = if (step.cmd == "click") read() else break
                if (now.pkg != screen.pkg || !PilotRules.sameControls(screen.items.map { it.label }, now.items.map { it.label })) break
                screen = now
            }
            if (!acted) return "مش عارف أعمل إيه بعد كده، فوقفت."
        }
        return "وقفت بعد $ROUNDS شاشة. قولي لو فيه باقي."
    }

    private fun check() {
        if (stopped.isNotEmpty()) throw Stopped(stopped)
        if (!getSystemService(PowerManager::class.java).isInteractive || getSystemService(KeyguardManager::class.java).isKeyguardLocked)
            throw Stopped("الموبايل اتقفل فوقفت.")
    }

    // -------------------------------------------------------------- reading
    /** Mid-animation a screen can read as empty, and the AI then guesses: look again first. */
    private fun read(): Screen {
        repeat(3) { readOnce().let { if (it.items.isNotEmpty()) return it }; SystemClock.sleep(700) }
        return readOnce()
    }

    private fun readOnce(): Screen {
        check()
        val items = ArrayList<Item>()
        val out = StringBuilder()
        var front = ""
        val seen = HashSet<String>()
        for (w in windows) { // the top window comes first
            if (w.type == AccessibilityWindowInfo.TYPE_INPUT_METHOD || w.type == AccessibilityWindowInfo.TYPE_ACCESSIBILITY_OVERLAY) continue
            val root = w.root ?: continue
            val pkg = root.packageName?.toString() ?: continue
            if (w.type != AccessibilityWindowInfo.TYPE_APPLICATION && !w.isActive) continue // status and navigation bars
            guard(pkg)
            if (front.isEmpty() || w.isActive) front = pkg
            if (pkg == packageName) { out.append("(Ultron itself is in front: open the app you need)\n"); continue }
            out.append("App: ${appName(pkg)}\n")
            walk(root, pkg, items, out, seen)
        }
        if (out.isEmpty()) out.append("(this screen shows me no buttons or text)")
        return Screen(front, PilotRules.listed(out.toString()).take(9000), items)
    }

    private fun walk(n: AccessibilityNodeInfo, pkg: String, items: MutableList<Item>, out: StringBuilder, seen: MutableSet<String>) {
        if (!n.isVisibleToUser || items.size >= 120) return
        val own = own(n)
        val use = n.isClickable || n.isEditable || n.isCheckable
        if (use || n.isScrollable) {
            val label = own.ifEmpty { if (use) inside(n) else "" }
            val kind = when { n.isEditable -> "field"; n.isCheckable -> "switch"; n.isClickable -> "button"; else -> "scroll area" }
            items.add(Item(n, label, pkg))
            out.append("#${items.size} $kind \"${PilotRules.redact(label.ifEmpty { codeName(n) })}\"")
            if (n.isPassword) out.append(" (password: only the user may fill this)")
            else if (n.isEditable && !n.text.isNullOrEmpty() && !n.isShowingHintText) out.append(" = \"${PilotRules.redact(n.text.toString().take(200))}\"")
            if (n.isCheckable) out.append(if (n.isChecked) " on" else " off")
            if (n.isSelected) out.append(" selected")
            if (!n.isEnabled) out.append(" greyed out")
            out.append('\n')
            seen.add(label)
        } else if (own.isNotEmpty() && seen.none { own in it }) {
            out.append("text \"${PilotRules.redact(own)}\"\n")
        }
        for (i in 0 until n.childCount) n.getChild(i)?.let { walk(it, pkg, items, out, seen) }
    }

    private fun own(n: AccessibilityNodeInfo): String {
        val hint = if (android.os.Build.VERSION.SDK_INT >= 26) n.hintText else null
        val words = if (n.isEditable) n.contentDescription ?: hint ?: n.text?.takeIf { n.isShowingHintText } else n.contentDescription?.takeIf { it.isNotBlank() } ?: n.text
        return words?.toString()?.replace(Regex("\\s+"), " ")?.trim()?.take(120) ?: ""
    }

    /** A row's words sit in its children. */
    private fun inside(n: AccessibilityNodeInfo, depth: Int = 0): String {
        if (depth > 4) return ""
        val parts = ArrayList<String>()
        for (i in 0 until n.childCount) {
            val c = n.getChild(i) ?: continue
            if (c.isVisibleToUser && !c.isPassword) (own(c).ifEmpty { inside(c, depth + 1) }).takeIf { it.isNotEmpty() }?.let { parts.add(it) }
        }
        return parts.joinToString(", ").take(160)
    }

    private fun codeName(n: AccessibilityNodeInfo) = n.viewIdResourceName?.substringAfterLast('/') ?: ""

    private fun appName(pkg: String) = try { packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString() } catch (_: Exception) { pkg }

    private fun guard(pkg: String) {
        if (PilotRules.blocked(pkg, appName(pkg)))
            throw Stopped("مبدخلش في شاشات الفلوس وكلمات السر والصلاحيات. اعملها انت لو سمحت.")
    }

    // --------------------------------------------------------------- acting
    private fun act(s: PilotRules.Step, screen: Screen): String {
        val item = if (s.cmd == "click") {
            val (at, problem) = PilotRules.pick(screen.items.map { PilotRules.redact(it.label.ifEmpty { codeName(it.node) }) }, s.id, s.text)
            screen.items[at ?: return problem]
        } else s.id?.let { screen.items.getOrNull(it - 1) ?: return "there is no #$it" }
        if (item != null && (!item.node.refresh() || !item.node.isVisibleToUser)) return "#${s.id} is gone, look again"
        if (item != null) guard(item.pkg)
        return when (s.cmd) {
            "open" -> open(s.text, screen.pkg)
            "click" -> {
                val n = item!!.node
                if (n.isPassword) return "that is a password box: only the user may touch it"
                val label = own(n).ifEmpty { inside(n) } // as it reads now, not as it did before
                val drafted = screen.items.any { it.node.isEditable && it.node.refresh() && !it.node.isShowingHintText && !it.node.text.isNullOrBlank() && !PilotRules.enterIsSafe(it.label, codeName(it.node)) }
                if (!n.isEditable && PilotRules.risky(label, codeName(n), drafted) && !yes("دوس على «${label.ifEmpty { "زر من غير اسم" }}» في ${appName(item.pkg)}؟"))
                    throw Stopped("Okay, I didn't do it.")
                val already = if (n.isSelected) OPEN_ALREADY else ""
                if (n.refresh() && (press(n) || tap(n))) "tapped \"${PilotRules.redact(label)}\"$already" else "the tap didn't work"
            }
            "type" -> {
                val n = item!!.node
                if (n.isPassword) throw Stopped("That's a password box. Please fill it in yourself.")
                if (!PilotRules.typable(s.text)) throw Stopped("That looks like a card number. Please type it yourself.")
                if (!n.isEditable) return "#${s.id} is not a field"
                n.performAction(AccessibilityNodeInfo.ACTION_FOCUS)
                if (n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, Bundle().apply { putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, s.text) })) "ok" else "typing didn't work"
            }
            "press" -> when (s.text) {
                "enter" -> enter()
                else -> if (performGlobalAction(when (s.text) { "back" -> GLOBAL_ACTION_BACK; "home" -> GLOBAL_ACTION_HOME; else -> GLOBAL_ACTION_NOTIFICATIONS })) "ok" else "that didn't work"
            }
            "scroll" -> {
                val target = item?.node ?: screen.items.map { it.node }.filter { it.isScrollable }.maxByOrNull { val r = Rect(); it.getBoundsInScreen(r); r.width() * r.height() }
                // Only up/down: "forward" on a sideways pager (TikTok) opens the creator's profile.
                val way = (if (s.text == "up") AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_UP else AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_DOWN).id
                if (target != null && target.actionList.any { it.id == way } && target.performAction(way)) {
                    // A list moves a page at a time, a web page only a fifth of one.
                    if (target.className?.contains("WebView") == true) repeat(2) { SystemClock.sleep(150); target.performAction(way) }
                    settle()
                    if (readOnce().text != screen.text) return "ok"
                }
                // Video feeds (TikTok, YouTube Shorts) have no up/down action, or ignore it: move a finger instead.
                val r = Rect().also { target?.getBoundsInScreen(it) }
                if (r.isEmpty) r.set(0, 0, resources.displayMetrics.widthPixels, resources.displayMetrics.heightPixels)
                if (swipe(r, s.text == "up")) { settle(); if (readOnce().text != screen.text) return "ok" }
                if (target == null) "nothing scrolls here" else "it doesn't scroll further"
            }
            else -> { SystemClock.sleep(s.text.toLong()); "ok" }
        }
    }

    private fun enter(): String {
        val f = findFocus(AccessibilityNodeInfo.FOCUS_INPUT) ?: return "no field is selected"
        guard(f.packageName?.toString() ?: "")
        if (f.isPassword) throw Stopped("That's a password box. Please finish it yourself.")
        if (!PilotRules.enterIsSafe(own(f), codeName(f)) && !yes("Press Enter in ${appName(f.packageName.toString())}? It may send this."))
            throw Stopped("Okay, I didn't send it.")
        return if (f.refresh() && f.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_IME_ENTER.id)) "ok" else "Enter didn't work"
    }

    private fun press(n: AccessibilityNodeInfo): Boolean = n.isClickable && n.performAction(AccessibilityNodeInfo.ACTION_CLICK)

    private fun tap(n: AccessibilityNodeInfo): Boolean {
        val r = Rect()
        n.getBoundsInScreen(r)
        if (r.isEmpty) return false
        return gesture(Path().apply { moveTo(r.exactCenterX(), r.exactCenterY()) }, 60)
    }

    /** A finger up the middle of [r] (content moves down, "scroll down"), or down it for [up]. */
    private fun swipe(r: Rect, up: Boolean): Boolean {
        val (from, to) = if (up) 0.3f to 0.7f else 0.7f to 0.3f
        // Slow, so a list doesn't fly past what Pilot has to read.
        return gesture(Path().apply { moveTo(r.exactCenterX(), r.top + r.height() * from); lineTo(r.exactCenterX(), r.top + r.height() * to) }, 700)
    }

    private fun gesture(path: Path, ms: Long): Boolean {
        val done = SynchronousQueue<Boolean>()
        val g = GestureDescription.Builder().addStroke(GestureDescription.StrokeDescription(path, 0, ms)).build()
        return dispatchGesture(g, object : GestureResultCallback() {
            override fun onCompleted(d: GestureDescription?) { done.offer(true, 1, TimeUnit.SECONDS) }
            override fun onCancelled(d: GestureDescription?) { done.offer(false, 1, TimeUnit.SECONDS) }
        }, null) && done.poll(2, TimeUnit.SECONDS) == true
    }

    private fun apps() = packageManager.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0).map { it.loadLabel(packageManager).toString() to it.activityInfo.packageName }

    private fun open(name: String, front: String): String {
        val site = Regex("""^(https?://)?([\w-]+(\.[\w-]+)+(/\S*)?)$""").find(name.trim())
        val intent = if (site != null) Intent(Intent.ACTION_VIEW, Uri.parse("https://" + site.groupValues[2])) else {
            val apps = apps()
            val want = name.trim().lowercase()
            val (label, pkg) = apps.firstOrNull { it.first.lowercase() == want } ?: apps.filter { want in it.first.lowercase() || it.first.lowercase() in want }.maxByOrNull { it.first.length }
                ?: return "$NO_APP \"$name\" on this phone"
            if (PilotRules.blocked(pkg, label)) throw Stopped("مبدخلش في تطبيقات الفلوس وكلمات السر والصلاحيات. افتح $label انت لو سمحت.")
            if (pkg == front) return "$label is already open and in front: go on from this screen, don't open it again"
            packageManager.getLaunchIntentForPackage(pkg) ?: return "$label can't be opened"
        }
        val before = SystemClock.uptimeMillis()
        try { startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) { return "it didn't open" }
        while (lastEvent < before && SystemClock.uptimeMillis() - before < 4000) SystemClock.sleep(50)
        SystemClock.sleep(600)
        return "ok"
    }

    /** Waits until the screen has been quiet for a moment, 3 seconds at most. */
    private fun settle() {
        val t = SystemClock.uptimeMillis()
        SystemClock.sleep(250)
        while (SystemClock.uptimeMillis() - lastEvent < 350 && SystemClock.uptimeMillis() - t < 3000) SystemClock.sleep(50)
        check()
    }

    // --------------------------------------------------------------- asking
    private fun ask(routes: MutableList<PilotRoute>, user: String): String {
        refused = 0
        val said = PilotRules.quickest(routes, 6_000, { check(); SystemClock.sleep(2_000) }) { r ->
            check()
            var c: HttpURLConnection? = null
            try {
                c = URL(r.url).openConnection() as HttpURLConnection
                calls.add(c)
                c.instanceFollowRedirects = false // the key goes nowhere else
                c.connectTimeout = 8_000
                c.readTimeout = 25_000
                c.requestMethod = "POST"
                c.doOutput = true
                c.setRequestProperty("Content-Type", "application/json")
                c.setRequestProperty("Authorization", "Bearer ${r.key}")
                val messages = JSONArray().put(JSONObject().put("role", "system").put("content", PilotRules.PROMPT)).put(JSONObject().put("role", "user").put("content", user))
                val body = JSONObject(r.body.toString()).put("messages", messages).put("stream", false)
                c.outputStream.use { it.write(body.toString().toByteArray()) }
                if (c.responseCode != 200) { refused = c.responseCode; return@quickest null }
                val text = JSONObject(c.inputStream.bufferedReader().readText()).getJSONArray("choices").getJSONObject(0).getJSONObject("message").optString("content")
                val plain = text.replace(Regex("(?s)<think>.*?</think>"), "").trim()
                if (plain.isNotEmpty() && plain != "null") return@quickest plain
            } catch (_: Exception) {
                // this one is busy or away: the next one answers
                if (refused == 0) refused = PilotRules.NO_NET
            } finally {
                c?.let { calls.remove(it); it.disconnect() }
            }
            null
        }
        hangUp() // whoever is still thinking about this screen
        check()
        return said ?: throw Stopped(PilotRules.silent(refused))
    }

    /** Your yes, on Ultron's own bar. No answer in 30 seconds means no. */
    private fun yes(question: String): Boolean {
        show(question, listOf("No", "Yes"))
        val ok = answers.poll(30, TimeUnit.SECONDS) == true
        check()
        return ok
    }

    // -------------------------------------------------------------- the bar
    @SuppressLint("SetTextI18n")
    private fun show(text: String, buttons: List<String>?) = main.post {
        val d = resources.displayMetrics.density
        fun px(v: Int) = (v * d).toInt()
        val manager = getSystemService(WindowManager::class.java)
        val box = bar ?: LinearLayout(this).apply {
            gravity = Gravity.CENTER_VERTICAL
            setPadding(px(16), px(8), px(8), px(8))
            background = GradientDrawable().apply { setColor(Color.parseColor("#F0170808")); cornerRadius = 24 * d; setStroke(px(1), Color.parseColor("#FF3A3A")) }
            filterTouchesWhenObscured = true // no other app may cover the question
            val p = WindowManager.LayoutParams(resources.displayMetrics.widthPixels - px(24), WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.TRANSLUCENT)
            p.gravity = Gravity.TOP
            p.y = px(40)
            try { manager.addView(this, p) } catch (_: Exception) { return@post }
            bar = this
        }
        box.removeAllViews()
        box.addView(TextView(this).apply { this.text = "عتريس: $text"; setTextColor(Color.WHITE); textSize = 14f; maxLines = 4 }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        for (b in buttons ?: emptyList()) box.addView(Button(this).apply {
            this.text = b
            isAllCaps = false
            filterTouchesWhenObscured = true
            setOnClickListener { if (b == "إيقاف" || b == "STOP") halt("دست إيقاف، فوقفت.") else answers.offer(b == "نعم" || b == "Yes") }
        })
    }

    private fun hide() {
        bar?.let { try { getSystemService(WindowManager::class.java).removeView(it) } catch (_: Exception) {} }
        bar = null
    }

    // ---------------------------------------------------------------- the orb
    // Pilot already owns a window over other apps, so when Pilot is on the orb rides on it:
    // no "appear on top" permission and no second foreground notification.
    private var orbView: NeuralOrbView? = null
    private var orbLp: WindowManager.LayoutParams? = null

    fun orbShow() = main.post {
        if (orbView != null) return@post
        val d = resources.displayMetrics.density
        val size = (64 * d).toInt()
        val view = NeuralOrbView(this)
        val p = WindowManager.LayoutParams(size, size, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT)
        p.gravity = Gravity.TOP or Gravity.END
        p.x = (12 * d).toInt()
        p.y = (90 * d).toInt()
        view.onTap = {
            packageManager.getLaunchIntentForPackage(packageName)?.let {
                it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
                startActivity(it)
            }
        }
        view.onLongPress = { orbHide() }
        view.onDrag = { dx, dy ->
            p.x = kotlin.math.max(0, (p.x - dx).toInt())
            p.y = kotlin.math.max(0, (p.y + dy).toInt())
            try { getSystemService(WindowManager::class.java).updateViewLayout(view, p) } catch (_: Exception) {}
        }
        try {
            getSystemService(WindowManager::class.java).addView(view, p)
            orbView = view
            orbLp = p
        } catch (_: Exception) {}
    }

    fun orbHide() = main.post {
        orbView?.let { try { getSystemService(WindowManager::class.java).removeView(it) } catch (_: Exception) {} }
        orbView = null
        orbLp = null
    }

    fun orbState(s: String) = main.post {
        orbView?.setPhase(
            when (s) {
                "listening" -> NeuralOrbView.Phase.LISTENING
                "thinking" -> NeuralOrbView.Phase.THINKING
                "speaking" -> NeuralOrbView.Phase.SPEAKING
                else -> NeuralOrbView.Phase.IDLE
            },
        )
    }

    fun orbLevel(l: Float) = main.post { orbView?.setLevel(l) }

    companion object {
        const val ROUNDS = 25 // screens looked at per request
        private const val NO_APP = "no app called"
        private const val OPEN_ALREADY = ", which was already selected: if that is all the request asked for, say done"
        @Volatile var on: PilotService? = null
    }
}
