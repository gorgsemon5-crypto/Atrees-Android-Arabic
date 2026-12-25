package com.atrees.phone

import android.app.Activity
import android.app.SearchManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.os.BatteryManager
import android.os.Handler
import android.os.Looper
import android.provider.AlarmClock
import android.provider.ContactsContract
import android.provider.MediaStore
import android.provider.Settings
import android.view.KeyEvent
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.Permission
import app.tauri.annotation.PermissionCallback
import app.tauri.annotation.TauriPlugin
import app.tauri.PermissionState
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.Calendar
import java.util.Locale
import java.util.concurrent.Executors
import kotlin.math.roundToInt

@InvokeArg
class CommandArgs {
    var action: String = ""
    var text: String = ""
    /** Where to search: youtube, google or play. Empty for everything else. */
    var site: String = ""
    var number: Int = -1
    var hour: Int = -1
    var minute: Int = -1
}

@InvokeArg
class LookupArgs {
    var kind: String = ""
    var query: String = ""
}

/**
 * The instant commands (frontend/src/lib/commands.ts), with what every app may do: no permission is
 * asked for. Media keys and volume are adapted from Vikas Kashyap's Ultron phone app (Player.kt).
 */
@TauriPlugin(
    permissions = [Permission(strings = [android.Manifest.permission.READ_CONTACTS], alias = "contacts")]
)
class CommandPlugin(private val activity: Activity) : Plugin(activity) {
    private val work = Executors.newSingleThreadExecutor()
    /** The name waiting for the contacts permission, so the answer goes back to the same question. */
    private var asking: String? = null
    /** That question was for a WhatsApp chat, not a phone call. */
    private var askingWhatsapp = false
    /** A permission question is on screen: the callback answers it, not this call. */
    private var waiting = false
    private val audio get() = activity.getSystemService(Context.AUDIO_SERVICE) as AudioManager

    @Command
    fun run(invoke: Invoke) {
        val a = invoke.parseArgs(CommandArgs::class.java)
        waiting = false
        val said = try { act(a, invoke) } catch (_: ActivityNotFoundException) { if (a.action in CLOCK) "Your clock app doesn't let me set that. Please set it there yourself." else null }
            catch (_: SecurityException) { "Your phone didn't allow that." }
        if (waiting) return // the contacts question is on screen; contactsAnswered answers it
        val answer = { text: String? -> invoke.resolve(JSObject().apply { if (text != null) put("said", text) }) }
        val sound = when (a.action) { "play", "next", "previous", "playthis" -> true; "pause" -> false; else -> null }
        if (said == null || sound == null || said == SILENT) return answer(said)
        // A music app may ignore the key, or none may be open: say what really happened. A song
        // that only opened a search page is not a song that is playing.
        Handler(Looper.getMainLooper()).postDelayed({
            val truth = when {
                audio.isMusicActive == sound -> said
                // A song that only opened a search page is not a song that is playing.
                a.action == "playthis" ->
                    if (arabicUi()) "فتحتلك ${a.text.trim()}، دوس على اللي عايزه."
                    else "I opened ${a.text.trim()} - tap the one you want."
                sound -> "Nothing started playing. Open your music app first."
                else -> "It's still playing. Please pause it in its app."
            }
            answer(truth)
        }, 1500)
    }

    /** A search page or news feed for frontend/src/lib/skills.ts. Only these two addresses, and no redirects: a web page can't send Ultron anywhere. */
    @Command
    fun lookup(invoke: Invoke) {
        val a = invoke.parseArgs(LookupArgs::class.java)
        val base = LOOKUPS[a.kind] ?: return invoke.reject("Unknown lookup")
        val india = Locale.getDefault().country == "IN"
        val where = if (a.kind == "news") (if (india) "&hl=en-IN&gl=IN&ceid=IN:en" else "&hl=en-US&gl=US&ceid=US:en") else ""
        val url = if (a.kind == "news" && a.query.isBlank()) "https://news.google.com/rss?${where.drop(1)}" else base + Uri.encode(a.query.take(200)) + where
        work.execute {
            var c: HttpURLConnection? = null
            try {
                c = URL(url).openConnection() as HttpURLConnection
                c.instanceFollowRedirects = false
                c.connectTimeout = 6_000
                c.readTimeout = 8_000
                c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36")
                if (c.responseCode != 200) throw IOException("HTTP ${c.responseCode}")
                val page = c.inputStream.reader().use { r ->
                    val out = StringBuilder()
                    val part = CharArray(8192)
                    while (out.length < 400_000) { val n = r.read(part); if (n < 0) break; out.append(part, 0, n) }
                    out.toString()
                }
                invoke.resolve(JSObject().apply { put("page", page) })
            } catch (e: Exception) {
                invoke.reject("lookup failed: ${e.message}")
            } finally {
                c?.disconnect()
            }
        }
    }

    /** What Ultron says, or null when this phone can't: the sentence then goes to the AI. */
    private fun act(a: CommandArgs, invoke: Invoke): String? = when (a.action) {
        "open" -> open(a.text)
        "settings" -> PAGES[a.text]?.let { page ->
            go(Intent(page))
            // Named in Arabic, so «افتح عدم الإزعاج» does not come back half English.
            if (arabicUi()) "بفتح ${PAGE_AR[a.text] ?: "الإعدادات"}." else "Opening settings."
        }
        "alarm" -> if (a.hour !in 0..23 || a.minute !in 0..59) null else {
            go(Intent(AlarmClock.ACTION_SET_ALARM).putExtra(AlarmClock.EXTRA_HOUR, a.hour).putExtra(AlarmClock.EXTRA_MINUTES, a.minute)
                .putExtra(AlarmClock.EXTRA_MESSAGE, a.text.take(60)).putExtra(AlarmClock.EXTRA_SKIP_UI, true))
            "Alarm set for ${clock(a.hour, a.minute)}."
        }
        "timer" -> if (a.number !in 1..86400) null else {
            countdown(a.number, "")?.let { "Your clock app doesn't take timers from me, so I set an alarm for $it instead." } ?: "Timer set: ${span(a.number)}."
        }
        "remindat" -> if (a.hour !in 0..23 || a.minute !in 0..59 || a.text.isBlank()) null else {
            go(Intent(AlarmClock.ACTION_SET_ALARM).putExtra(AlarmClock.EXTRA_HOUR, a.hour).putExtra(AlarmClock.EXTRA_MINUTES, a.minute)
                .putExtra(AlarmClock.EXTRA_MESSAGE, a.text.take(100)).putExtra(AlarmClock.EXTRA_SKIP_UI, true))
            "I'll remind you at ${clock(a.hour, a.minute)}: ${a.text}. It's in your clock app."
        }
        "remindin" -> if (a.number !in 1..86400 || a.text.isBlank()) null else {
            val at = countdown(a.number, a.text.take(100))
            "I'll remind you ${if (at == null) "in ${span(a.number)}" else "at $at"}: ${a.text}. It's in your clock app."
        }
        "pause" -> if (!audio.isMusicActive) SILENT else { key(KeyEvent.KEYCODE_MEDIA_PAUSE); "Paused." }
        "play" -> { key(KeyEvent.KEYCODE_MEDIA_PLAY); "Playing." }
        "next" -> { key(KeyEvent.KEYCODE_MEDIA_NEXT); "Next one." }
        "previous" -> { key(KeyEvent.KEYCODE_MEDIA_PREVIOUS); "The one before." }
        // The real level comes back, not "Louder.": a phone in Do Not Disturb or with a fixed
        // volume ignores the change, and then saying it got louder is a lie.
        "louder" -> { audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI); volumeNow() }
        "quieter" -> { audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI); volumeNow() }
        "volume" -> if (a.number !in 0..100) null else volume(a.number)
        "torch" -> torch(a.number == 1)
        "battery" -> battery()
        // The dialer opens with the number: you press call.
        // The dialer opens with the number: you press call. A name is looked up in contacts first.
        "call" -> if (Regex("""\+?\d{3,15}""").matches(a.text)) {
            go(Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", a.text, null)))
            if (arabicUi()) "الرقم جاهز، اضغط اتصال لما تكون جاهز." else "Press call when you're ready."
        } else contactCall(a.text, invoke)
        "playthis" -> play(a.text.take(100))
        "search" -> search(a.site, a.text.take(100))
        "navigate" -> navigate(a.text.take(120))
        "whatsapp" -> whatsapp(a.text.take(60), invoke)
        else -> null
    }

    /**
     * «اتصل بماما»: the name becomes the number in contacts. It never guesses between two people:
     * it says who it found and asks for the rest of the name.
     */
    private fun contactCall(name: String, invoke: Invoke): String? {
        val wanted = name.trim().removePrefix("ب").removePrefix("ال").trim()
        if (wanted.length < 2) return null
        if (getPermissionState("contacts") != PermissionState.GRANTED) {
            asking = wanted
            askingWhatsapp = false
            waiting = true
            requestPermissionForAlias("contacts", invoke, "contactsAnswered")
            return null
        }
        return findContact(wanted)
    }

    @PermissionCallback
    private fun contactsAnswered(invoke: Invoke) {
        val name = asking
        asking = null
        waiting = false
        if (getPermissionState("contacts") != PermissionState.GRANTED) {
            val no = if (arabicUi()) "مش هقدر أجيب الرقم من غير إذن جهات الاتصال." else "I can't look a name up without your contacts permission."
            return invoke.resolve(JSObject().apply { put("said", no) })
        }
        val said = if (name == null) null else if (askingWhatsapp) openWhatsapp(name) else findContact(name)
        askingWhatsapp = false
        invoke.resolve(JSObject().apply { if (said != null) put("said", said) })
    }

    /**
     * \u00ab\u0631\u0648\u062d \u0639\u0644\u0649 \u0627\u0644\u0645\u062d\u0637\u0629\u00bb: the map opens on the place itself, so this needs no model and no key.
     */
    private fun navigate(place: String): String? {
        val q = place.trim()
        if (q.isEmpty()) return null
        val ar = arabicUi()
        return try {
            go(Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=" + Uri.encode(q))))
            if (ar) "\u0628\u0641\u062a\u062d \u0627\u0644\u062e\u0631\u064a\u0637\u0629 \u0639\u0644\u0649 $q." else "Opening the map on $q."
        } catch (_: ActivityNotFoundException) {
            go(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/maps/search/?api=1&query=" + Uri.encode(q))))
            if (ar) "\u0628\u0641\u062a\u062d \u062e\u0631\u0627\u064a\u0637 \u062c\u0648\u062c\u0644 \u0639\u0644\u0649 $q." else "Opening Google Maps on $q."
        }
    }

    /**
     * \u00ab\u0627\u0628\u0639\u062a \u0631\u0633\u0627\u0644\u0629 \u0644\u0623\u062d\u0645\u062f \u0639\u0644\u0649 \u0627\u0644\u0648\u0627\u062a\u0633\u0627\u0628\u00bb: his chat opens, ready to type. Nothing is written or sent for him.
     */
    private fun whatsapp(name: String, invoke: Invoke): String? {
        val wanted = name.trim()
        if (wanted.length < 2) return null
        if (getPermissionState("contacts") != PermissionState.GRANTED) {
            asking = wanted
            askingWhatsapp = true
            waiting = true
            requestPermissionForAlias("contacts", invoke, "contactsAnswered")
            return null
        }
        return openWhatsapp(wanted)
    }

    private fun openWhatsapp(name: String): String {
        val ar = arabicUi()
        val found = matches(name)
        when {
            found.isEmpty() -> return if (ar) "\u0645\u0641\u064a\u0634 \u062d\u062f \u0627\u0633\u0645\u0647 \u00ab$name\u00bb \u0641\u064a \u062c\u0647\u0627\u062a \u0627\u0644\u0627\u062a\u0635\u0627\u0644." else "Nobody called $name is in your contacts."
            found.size > 1 -> {
                val names = found.map { it.first }.distinct().take(3)
                return if (ar) "\u0641\u064a\u0647 \u0623\u0643\u062a\u0631 \u0645\u0646 \u0648\u0627\u062d\u062f: ${names.joinToString("\u060c ")}. \u0642\u0648\u0644 \u0627\u0644\u0627\u0633\u0645 \u0643\u0627\u0645\u0644."
                else "More than one: ${names.joinToString(", ")}. Say the full name."
            }
        }
        val (who, number) = found.first()
        // wa.me wants the number with its country code. A contact saved the local way ("0101...")
        // would open nothing, so the phone's own converter is asked first, and its answer wins.
        val iso = try {
            val tm = activity.getSystemService(Context.TELEPHONY_SERVICE) as? android.telephony.TelephonyManager
            (tm?.simCountryIso?.ifEmpty { null } ?: tm?.networkCountryIso?.ifEmpty { null }
                ?: activity.resources.configuration.locales.get(0).country).uppercase(Locale.ROOT)
        } catch (_: Exception) {
            "EG"
        }
        val e164 = try { android.telephony.PhoneNumberUtils.formatNumberToE164(number, iso) } catch (_: Exception) { null }
        val digits = (e164 ?: number).filter { it.isDigit() }
        if (digits.length < 7) return if (ar) "\u0631\u0642\u0645 $who \u0645\u0634 \u0635\u0627\u0644\u062d \u0644\u0644\u0648\u0627\u062a\u0633\u0627\u0628." else "The number saved for $who does not look like a phone number."
        if (activity.packageManager.getLaunchIntentForPackage("com.whatsapp") == null)
            return if (ar) "\u0627\u0644\u0648\u0627\u062a\u0633\u0627\u0628 \u0645\u0634 \u0645\u062a\u062b\u0628\u062a \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0628\u0627\u064a\u0644." else "WhatsApp is not installed on this phone."
        return try {
            go(Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$digits")).setPackage("com.whatsapp"))
            if (ar) "\u0641\u062a\u062d\u062a\u0644\u0643 \u0645\u062d\u0627\u062f\u062b\u0629 $who \u0639\u0644\u0649 \u0627\u0644\u0648\u0627\u062a\u0633\u0627\u0628\u060c \u0627\u0643\u062a\u0628 \u0627\u0644\u0644\u064a \u0639\u0627\u064a\u0632\u0647 \u0648\u0627\u0628\u0639\u062a." else "I opened $who on WhatsApp - type it and send."
        } catch (_: ActivityNotFoundException) {
            if (ar) "\u0645\u0642\u062f\u0631\u062a\u0634 \u0623\u0641\u062a\u062d \u0627\u0644\u0648\u0627\u062a\u0633\u0627\u0628." else "I couldn't open WhatsApp."
        }
    }

    /** Every contact whose name is that one, with the number saved for them. */
    private fun matches(name: String): List<Pair<String, String>> {
        val uri = ContactsContract.CommonDataKinds.Phone.CONTENT_URI
        val cols = arrayOf(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER)
        val hits = LinkedHashMap<String, String>()
        try {
            activity.contentResolver.query(uri, cols, null, null, "${ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME} ASC")?.use { c ->
                val nameAt = c.getColumnIndexOrThrow(cols[0])
                val numberAt = c.getColumnIndexOrThrow(cols[1])
                while (c.moveToNext() && hits.size < 25) {
                    val who = c.getString(nameAt)?.trim() ?: continue
                    val number = c.getString(numberAt)?.trim() ?: continue
                    if (same(who, name) && !hits.containsKey(who)) hits[who] = number
                }
            }
        } catch (_: SecurityException) {
            return emptyList()
        }
        return hits.map { it.key to it.value }
    }

    /** One match dials. Two say who they are. None says so. */
    private fun findContact(name: String): String? {
        val uri = ContactsContract.CommonDataKinds.Phone.CONTENT_URI
        val cols = arrayOf(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER)
        val hits = LinkedHashMap<String, String>()
        try {
            activity.contentResolver.query(uri, cols, null, null, "${ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME} ASC")?.use { c ->
                val nameAt = c.getColumnIndexOrThrow(cols[0])
                val numberAt = c.getColumnIndexOrThrow(cols[1])
                while (c.moveToNext() && hits.size < 25) {
                    val who = c.getString(nameAt)?.trim() ?: continue
                    val number = c.getString(numberAt)?.trim() ?: continue
                    if (same(who, name) && !hits.containsKey(who)) hits[who] = number
                }
            }
        } catch (_: SecurityException) {
            return if (arabicUi()) "مش هقدر أقرا جهات الاتصال." else "I can't read your contacts."
        }
        val arabic = arabicUi()
        return when (hits.size) {
            0 -> if (arabic) "مفيش حد اسمه «$name» في جهات الاتصال." else "Nobody called $name is in your contacts."
            1 -> {
                val who = hits.keys.first()
                go(Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", hits.values.first(), null)))
                if (arabic) "بتصل بـ $who." else "Calling $who."
            }
            else -> {
                val names = hits.keys.take(3)
                val more = if (hits.size > 3) (if (arabic) " وغيرهم" else " and others") else ""
                if (arabic) "فيه أكتر من واحد: ${names.joinToString("، ")}$more. قول الاسم كامل."
                else "More than one: ${names.joinToString(", ")}$more. Say the full name."
            }
        }
    }

    /** Arabic names are written several ways (أ إ آ ا, ة ه, ى ي): compare them as the same letters. */
    private fun same(contact: String, said: String): Boolean {
        val norm = { t: String ->
            t.lowercase(Locale.ROOT).replace("أ", "ا").replace("إ", "ا").replace("آ", "ا")
                .replace("ة", "ه").replace("ى", "ي").replace("\u0640", "").trim()
        }
        val a = norm(contact)
        val b = norm(said)
        return a.contains(b) || b.contains(a)
    }

    /** Starts a timer. Samsung's clock takes none from other apps: then it sets an alarm, and gives its time. */
    private fun countdown(seconds: Int, label: String): String? {
        try {
            go(Intent(AlarmClock.ACTION_SET_TIMER).putExtra(AlarmClock.EXTRA_LENGTH, seconds).putExtra(AlarmClock.EXTRA_MESSAGE, label.ifEmpty { null }).putExtra(AlarmClock.EXTRA_SKIP_UI, true))
            return null
        } catch (e: ActivityNotFoundException) {
            val (hour, minute) = alarmFor(Calendar.getInstance(), seconds) ?: throw e
            go(Intent(AlarmClock.ACTION_SET_ALARM).putExtra(AlarmClock.EXTRA_HOUR, hour).putExtra(AlarmClock.EXTRA_MINUTES, minute)
                .putExtra(AlarmClock.EXTRA_MESSAGE, label.ifEmpty { null }).putExtra(AlarmClock.EXTRA_SKIP_UI, true))
            return clock(hour, minute)
        }
    }

    private fun go(intent: Intent) = activity.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))

    /** Only an app whose name is that, or starts with it: "open the door" is not for us. */
    private fun open(name: String): String? {
        val pm = activity.packageManager
        // QUERY_ALL_PACKAGES in the manifest is what makes this the whole phone: without
        // it Android returns a short, silently filtered list and installed apps look missing.
        val apps = pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
            .map { AppNames.Hit(it.loadLabel(pm).toString(), it.activityInfo.packageName) }
            .distinctBy { it.id }
        val hit = AppNames.find(name, apps)
        if (hit != null) {
            val launch = pm.getLaunchIntentForPackage(hit.id)
            if (launch != null) {
                go(launch)
                // When it guessed, it says so and names what it opened, so one word corrects it.
                return when {
                    hit.sure == AppNames.Sure.NEAR && arabicUi() -> "مش متأكد، بس فتحت ${hit.label}. لو مش هو، قول الاسم تاني."
                    hit.sure == AppNames.Sure.NEAR -> "Not certain, but I opened ${hit.label}. Say the name again if that was wrong."
                    arabicUi() -> "بفتح ${hit.label}."
                    else -> "Opening ${hit.label}."
                }
            }
        }
        // Installed but with no launcher icon: saying "not installed" here would be a lie.
        val want = AppNames.fold(name)
        val alias = AppNames.ALIASES[want]
        if (alias != null && installedPackages(pm).any { it.startsWith(alias) })
            return if (arabicUi()) "متثبت على الموبايل، بس مفيش ليه أيقونة تتفتح منها." else "It is installed, but it has no icon to open."
        // Nothing matched: name the three apps that are closest instead of denying it exists.
        val near = AppNames.closest(name, apps)
        if (near.isNotEmpty())
            return if (arabicUi()) "مش لاقي «$name». عندك: ${near.joinToString("، ")}."
            else "No app called “$name”. You have: ${near.joinToString(", ")}."
        return null
    }

    private fun installedPackages(pm: PackageManager): List<String> =
        pm.getInstalledPackages(0).map { it.packageName }

    private fun arabicUi(): Boolean =
        activity.resources.configuration.locales.get(0).language.startsWith("ar")

    private fun key(code: Int) {
        audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, code))
        audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, code))
    }

    private fun volume(percent: Int): String {
        val most = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
        audio.setStreamVolume(AudioManager.STREAM_MUSIC, (percent * most / 100.0).roundToInt().coerceAtLeast(if (percent > 0) 1 else 0), AudioManager.FLAG_SHOW_UI)
        return volumeNow()
    }

    /** The level the phone is really at now, so a refused change is never reported as done. */
    private fun volumeNow(): String {
        val most = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
        val now = audio.getStreamVolume(AudioManager.STREAM_MUSIC)
        if (now == 0) return "Muted."
        val percent = if (most > 0) (now * 100.0 / most).roundToInt() else 0
        return "Volume $percent percent."
    }

    private fun torch(on: Boolean): String {
        val cameras = activity.getSystemService(Context.CAMERA_SERVICE) as CameraManager
        val ar = arabicUi()
        val none = if (ar) "الموبايل ده مفيهوش كشاف." else "This phone has no flashlight."
        return try {
            val id = cameras.cameraIdList.firstOrNull { cameras.getCameraCharacteristics(it).get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true } ?: return none
            cameras.setTorchMode(id, on)
            if (ar) (if (on) "الكشاف نور." else "الكشاف اتقفل.") else if (on) "Flashlight on." else "Flashlight off."
        } catch (_: Exception) {
            if (ar) "الكاميرا مشغولة، مش قادر أفتح الكشاف." else "The camera is busy, so I can't switch the flashlight."
        }
    }

    private fun battery(): String {
        val b = activity.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
        val left = b.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
        return if (arabicUi()) "البطارية ${left} في المية${if (b.isCharging) "، وبتتشحن" else ""}."
        else "Your battery is at $left percent${if (b.isCharging) ", and charging" else ""}."
    }

    /**
     * «ابحث عن قناة في اليوتيوب»: the app opens on its own search, so this needs no model and no
     * key - which is what made an everyday request fail when the free keys ran out.
     */
    private fun search(site: String, query: String): String? {
        val q = query.trim()
        val ar = arabicUi()
        val name = when (site) {
            "youtube" -> "youtube"
            "play" -> "play"
            else -> "google"
        }
        val intent = when (name) {
            "youtube" -> if (q.isEmpty()) null else Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/results?search_query=${Uri.encode(q)}")).setPackage("com.google.android.youtube")
            "play" -> if (q.isEmpty()) null else Intent(Intent.ACTION_VIEW, Uri.parse("market://search?q=${Uri.encode(q)}"))
            else -> if (q.isEmpty()) null else Intent(Intent.ACTION_WEB_SEARCH).putExtra(SearchManager.QUERY, q)
        }
        if (intent == null) {
            // Nothing to search for yet: open the app itself, which is the honest half of it.
            val pkg = when (name) { "youtube" -> "com.google.android.youtube"; "play" -> "com.android.vending"; else -> null }
            val launch = pkg?.let { activity.packageManager.getLaunchIntentForPackage(it) }
            if (launch != null) {
                go(launch)
                return if (ar) "بفتحلك $name، دوّر فيه اللي عايزه." else "I opened $name - search in it."
            }
            return null
        }
        return try {
            go(intent)
            if (ar) "بفتح $name على البحث عن $q." else "Searching $name for $q."
        } catch (_: ActivityNotFoundException) {
            go(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/search?q=${Uri.encode("$q $name")}")))
            if (ar) "بفتح البحث عن $q على جوجل." else "Searching the web for $q."
        }
    }

    /** Your music app plays it; without one that takes a search, YouTube shows it. */
    private fun play(what: String): String? {
        if (what.isBlank()) return null
        val ask = Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH).putExtra(SearchManager.QUERY, what).putExtra(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/*")
        return try {
            // With several music apps and no favourite, Android asks which one.
            val asks = activity.packageManager.resolveActivity(ask, PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName == "android"
            go(ask)
            // Whether something really started is checked below, after the screen settles.
            if (asks) "Pick the app that should play $what." else "Playing $what."
        } catch (_: ActivityNotFoundException) {
            go(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/results?search_query=${Uri.encode(what)}")))
            "Here is $what on YouTube."
        }
    }

    companion object {
        private val LOOKUPS = mapOf("web" to "https://html.duckduckgo.com/html/?q=", "news" to "https://news.google.com/rss/search?q=")
        private const val SILENT = "Nothing is playing."
        private val PAGES = mapOf(
            "main" to Settings.ACTION_SETTINGS, "wifi" to Settings.ACTION_WIFI_SETTINGS, "bluetooth" to Settings.ACTION_BLUETOOTH_SETTINGS,
            "display" to Settings.ACTION_DISPLAY_SETTINGS, "sound" to Settings.ACTION_SOUND_SETTINGS, "battery" to Intent.ACTION_POWER_USAGE_SUMMARY,
            "storage" to Settings.ACTION_INTERNAL_STORAGE_SETTINGS, "apps" to Settings.ACTION_APPLICATION_SETTINGS,
            "location" to Settings.ACTION_LOCATION_SOURCE_SETTINGS, "notifications" to "android.settings.ALL_APPS_NOTIFICATION_SETTINGS",
            // Android will not let an app flip these itself, so the honest action is its own panel,
            // the same way Wi-Fi and Bluetooth already work here.
            // the action Android actually answers to; there is no public constant for this one
            "dnd" to "android.settings.ZEN_MODE_SETTINGS", "airplane" to Settings.ACTION_AIRPLANE_MODE_SETTINGS,
            "batterysaver" to Settings.ACTION_BATTERY_SAVER_SETTINGS,
        )

        /** The panel's name in Arabic, for the sentence back. */
        private val PAGE_AR = mapOf(
            "main" to "الإعدادات", "wifi" to "إعدادات الواي فاي", "bluetooth" to "إعدادات البلوتوث",
            "display" to "إعدادات الشاشة والسطوع", "sound" to "إعدادات الصوت", "battery" to "استهلاك البطارية",
            "storage" to "إعدادات التخزين", "apps" to "إعدادات التطبيقات", "location" to "إعدادات الموقع",
            "notifications" to "إعدادات الإشعارات", "dnd" to "إعدادات عدم الإزعاج",
            "airplane" to "إعدادات وضع الطيران", "batterysaver" to "إعدادات توفير البطارية",
        )

        fun clock(h: Int, m: Int) = "${if (h % 12 == 0) 12 else h % 12}:${"%02d".format(m)} ${if (h < 12) "AM" else "PM"}"

        fun span(s: Int): String = listOf(s / 3600 to "hour", s / 60 % 60 to "minute", s % 60 to "second")
            .filter { it.first > 0 }.joinToString(" ") { "${it.first} ${it.second}${if (it.first == 1) "" else "s"}" }
    }
}

private val CLOCK = setOf("alarm", "timer", "remindat", "remindin")

/** The alarm that stands in for a timer: whole minutes, never early. Null when an alarm can't: under a minute, or a day away. */
internal fun alarmFor(now: Calendar, seconds: Int): Pair<Int, Int>? {
    if (seconds !in 60..86_000) return null
    val at = (now.clone() as Calendar).apply { add(Calendar.SECOND, seconds + 59) }
    return at.get(Calendar.HOUR_OF_DAY) to at.get(Calendar.MINUTE)
}
