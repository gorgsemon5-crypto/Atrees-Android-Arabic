package com.atrees.phone

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import android.util.Base64
import android.webkit.WebView
import app.tauri.PermissionState
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.Permission
import app.tauri.annotation.PermissionCallback
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.google.zxing.BinaryBitmap
import com.google.zxing.PlanarYUVLuminanceSource
import com.google.zxing.ReaderException
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import java.util.Locale
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

@InvokeArg
class ListenArgs {
    var lang: String = "en-US"
}

@InvokeArg
class SpeakArgs {
    var text: String = ""
    var lang: String = "en-US"
    var male: Boolean = true
    var rate: Float = 1f
    /** The Egyptian neural voice when there is a connection; the phone's own voice otherwise. */
    var neural: Boolean = true
}

@InvokeArg
class QrArgs {
    var gray: String = "" // base64, one brightness byte per pixel
    var width: Int = 0
}

/**
 * The phone's own ears and voice for the Ultron HUD (Android's WebView has no
 * Web Speech API). listen: one sentence via SpeechRecognizer. speak: Android
 * TextToSpeech, resolved when the sentence finishes. stop: cut both off.
 * qr: the text of a QR code in one camera picture (Android's web BarcodeDetector
 * needs a Google module many phones lack, and then silently finds nothing).
 * Nothing here talks to the network itself; Android's recognizer may.
 */
@TauriPlugin(
    permissions = [Permission(strings = [Manifest.permission.RECORD_AUDIO], alias = "microphone")]
)
class VoicePlugin(private val activity: Activity) : Plugin(activity) {
    private var recognizer: SpeechRecognizer? = null
    private var pending: Invoke? = null // the listen call still waiting for a sentence
    private var disconnects = 0
    /** The last attempt asked for on-device recognition: if it failed too, there is no pack. */
    private var offlineTried = false
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private val chosen = ConcurrentHashMap<String, Voice>() // looked up once: a phone has hundreds of voices
    private val broken = ConcurrentHashMap.newKeySet<String>() // voices that failed since the app opened
    private val sentences = ConcurrentHashMap<String, Pair<SpeakArgs, Voice?>>() // what is being said, in which chosen voice
    @Volatile private var using: Voice? = null
    @Volatile private var onlineAgain = 0L // no internet: leave the online voices alone until then
    private val speaking = ConcurrentHashMap<String, Invoke>()
    private var player: android.media.MediaPlayer? = null
    /** Fetching a neural sentence must not block the UI thread. */
    private val work = java.util.concurrent.Executors.newSingleThreadExecutor()

    override fun load(webView: WebView) {
        tts = TextToSpeech(activity) { status ->
            ttsReady = status == TextToSpeech.SUCCESS
            tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(id: String) {}
                override fun onDone(id: String) = finish(id)
                @Deprecated("Deprecated in Java")
                override fun onError(id: String) = failed(id)
                override fun onStop(id: String, interrupted: Boolean) = finish(id)
            })
        }
    }

    @Command
    fun listen(invoke: Invoke) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", invoke, "micAnswered")
            return
        }
        startListening(invoke)
    }

    @PermissionCallback
    private fun micAnswered(invoke: Invoke) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) startListening(invoke)
        else invoke.reject("Microphone permission denied")
    }

    private fun startListening(invoke: Invoke) {
        val args = invoke.parseArgs(ListenArgs::class.java)
        activity.runOnUiThread {
            if (!SpeechRecognizer.isRecognitionAvailable(activity)) {
                invoke.reject("This phone has no speech recognizer")
                return@runOnUiThread
            }
            if (pending != null) {
                recognizer?.cancel()
                answer(pending, "") // a newer listen replaces it
            }
            pending = invoke
            begin(invoke, args.lang)
        }
    }

    /** Resolve a waiting listen once with what was heard ("" means listen again). */
    private fun answer(invoke: Invoke?, text: String) {
        if (invoke == null || pending !== invoke) return
        pending = null
        disconnects = 0
        val out = JSObject()
        out.put("text", text)
        invoke.resolve(out)
    }

    private fun fail(invoke: Invoke, error: Int) {
        if (pending !== invoke) return
        pending = null
        invoke.reject(
            when {
                // Both attempts failed with no network: the phone has no Arabic pack to fall
                // back on. The app turns this code into one Arabic sentence that says so.
                offlineTried && (error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT) -> "offline-speech-missing"
                error == SpeechRecognizer.ERROR_SERVER_DISCONNECTED -> "Your phone's speech service isn't answering. Tap the core to try again."
                else -> "Speech recognizer error $error"
            },
        )
    }

    // One recognizer, reused. Destroying and re-binding it for every sentence makes some
    // phones' recognition service drop the connection: error 11, ERROR_SERVER_DISCONNECTED.
    private fun begin(invoke: Invoke, lang: String, fellBack: Boolean = false, offline: Boolean = false) {
        if (pending !== invoke) return // stopped or replaced while waiting to retry
        offlineTried = offline
        val r = recognizer ?: SpeechRecognizer.createSpeechRecognizer(activity).also { recognizer = it }
        r.setRecognitionListener(object : RecognitionListener {
            override fun onResults(results: Bundle) {
                answer(invoke, results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: "")
            }
            override fun onError(error: Int) {
                // A dropped recognizer may send more errors after its first: those are not about the new one.
                if (pending !== invoke || recognizer !== r) return
                when (error) {
                    // Silence and no match are normal ends of a turn. The JS side adds a short
                    // pause before reopening the mic so OEM recognizers can release audio focus.
                    SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT,
                    SpeechRecognizer.ERROR_CLIENT -> answer(invoke, "")
                    // A busy service must not be treated as silence: doing so immediately opens
                    // another recognizer and can spin forever while the microphone is unavailable.
                    SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> {
                        runCatching { r.cancel() }
                        runCatching { r.destroy() }
                        recognizer = null
                        if (++disconnects <= 3) {
                            Handler(Looper.getMainLooper()).postDelayed({ begin(invoke, lang, fellBack, offline) }, 500L * disconnects)
                        } else {
                            disconnects = 0
                            fail(invoke, error)
                        }
                    }
                    // The recognition service went away (seen on an Honor and a Pixel 11, also while
                    // nobody speaks): start over with a fresh one, a few times, slower each time: a new
                    // connection made while the old one still closes is dropped with it.
                    SpeechRecognizer.ERROR_SERVER_DISCONNECTED -> {
                        recognizer?.destroy()
                        recognizer = null
                        if (++disconnects <= 3) {
                            Handler(Looper.getMainLooper()).postDelayed({ begin(invoke, lang) }, 1_000L * disconnects)
                        } else {
                            disconnects = 0
                            fail(invoke, error)
                        }
                    }
                    // No network: the online model cannot answer, but the phone can still hear
                    // him if it has an Arabic pack for on-device recognition. Ask it once that
                    // way before telling him the microphone failed.
                    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> {
                        if (!offline) {
                            recognizer?.destroy()
                            recognizer = null
                            begin(invoke, lang, fellBack, true)
                        } else {
                            fail(invoke, error)
                        }
                    }
                    // Arabic dialects: a phone whose speech service ships a different Arabic
                    // locale (often "ar" or "ar-SA") rejects "ar-EG". Fall back to the base
                    // language once instead of failing the whole turn.
                    SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED, SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE -> {
                        val base = lang.substringBefore('-')
                        if (!fellBack && base.isNotEmpty() && base != lang) begin(invoke, base, true) else fail(invoke, error)
                    }
                    else -> fail(invoke, error)
                }
            }
            override fun onReadyForSpeech(params: Bundle?) {}
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onPartialResults(partialResults: Bundle?) {}
            override fun onEvent(eventType: Int, params: Bundle?) {}
        })
        try {
            r.startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
            // Some services pick the spoken language from the preference list, not EXTRA_LANGUAGE:
            // say "Arabic (Egypt)" first, then plain Arabic, so the Egyptian accent is not read as English.
            putStringArrayListExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, arrayListOf(lang, lang.substringBefore('-')))
            putExtra(RecognizerIntent.EXTRA_ONLY_RETURN_LANGUAGE_PREFERENCE, true)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
            // He waits long enough to notice: end the sentence sooner instead of holding the mic
            // open after he has stopped talking.
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 550L)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 400L)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 600L)
            // The online model hears an Egyptian accent far better than the offline one, and the
            // app already says so when there is no connection.
            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, offline)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, activity.packageName)
            // Android 13 and newer: the words he actually uses, so they are not heard as something else.
            putStringArrayListExtra("android.speech.extra.BIASING_STRINGS", arrayListOf(
                "عتريس", "يا عتريس", "أتريس", "Atrees",
                "واتساب", "يوتيوب", "فيس بوك", "تليجرام", "إنستجرام", "تيك توك", "ماسنجر",
                "الكشاف", "البلوتوث", "الواي فاي", "السطوع", "الصوت", "المنبه", "التذكير",
                "فكرني", "صحيني", "طنطا", "الجو", "افتح", "اقفل", "شغل", "وقف"
            ))
            })
        } catch (_: IllegalStateException) {
            // Some Android speech services throw instead of reporting ERROR_RECOGNIZER_BUSY.
            // Replace the broken session and retry; otherwise the JS promise can hang forever.
            if (pending !== invoke || recognizer !== r) return
            runCatching { r.cancel() }
            runCatching { r.destroy() }
            recognizer = null
            if (++disconnects <= 3) {
                Handler(Looper.getMainLooper()).postDelayed({ begin(invoke, lang, fellBack, offline) }, 350L * disconnects)
            } else {
                disconnects = 0
                fail(invoke, SpeechRecognizer.ERROR_RECOGNIZER_BUSY)
            }
        } catch (_: RuntimeException) {
            if (pending === invoke) fail(invoke, SpeechRecognizer.ERROR_CLIENT)
        }
    }

    /** The voice you chose in Settings. Where the phone has none, its usual one, lowered or raised. */
    private fun choose(t: TextToSpeech, want: Locale, male: Boolean) {
        // Without that language Android silently keeps the last one: English read by a Hindi voice.
        var locale = if (t.setLanguage(want) >= TextToSpeech.LANG_AVAILABLE) want else Locale.US.also { t.language = it }
        // An Arabic sentence read by an English voice is unintelligible. If Android says the
        // exact locale is missing, take any voice that is Arabic before giving up on it.
        if (want.language == "ar" && locale.language != "ar") {
            val arabicVoice = runCatching {
                t.voices.orEmpty().filterNotNull()
                    .filter { it.locale.language == "ar" && it.name !in broken }
                    .sortedBy { it.name }
                    .maxWithOrNull(compareBy({ it.locale.country == want.country }, { !it.isNetworkConnectionRequired }, { it.quality }))
            }.getOrNull()
            if (arabicVoice != null && t.setVoice(arabicVoice) == TextToSpeech.SUCCESS) {
                locale = arabicVoice.locale
            }
        }
        val key = "$locale $male"
        val voice = chosen[key] ?: find(t, locale, male)?.also { if (!it.isNetworkConnectionRequired) chosen[key] = it }
        using = voice?.takeIf { t.setVoice(it) == TextToSpeech.SUCCESS }
        // A man's voice was asked for, so the phone's own voice is lowered instead of being
        // left sounding like a woman when it has no Arabic man's voice to offer. 1f only when
        // the voice really is the sex he asked for: a voice whose name says nothing is lowered too.
        val actual = (using ?: runCatching { t.voice }.getOrNull())?.let { VoiceRules.isMale(it.name) }
        t.setPitch(
            when {
                actual == null -> if (male) 0.72f else 1f
                actual == male -> 1f
                male -> 0.7f
                else -> 1.15f
            },
        )
    }

    private fun find(t: TextToSpeech, locale: Locale, male: Boolean): Voice? {
        val all = runCatching { t.voices.orEmpty().filterNotNull() }.getOrDefault(emptyList())
            .filter { it.name !in broken && (!it.isNetworkConnectionRequired || System.currentTimeMillis() > onlineAgain) }
        val best = VoiceRules.pick(all.map {
            VoiceInfo(it.name, iso(it.locale), land(it.locale), it.quality, it.isNetworkConnectionRequired,
                TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features.orEmpty())
        }, iso(locale), land(locale), male)
        return all.firstOrNull { it.name == best?.name }
    }

    /** One sentence. A voice that turns out not to work is left out from then on, and the sentence said again. */
    private fun say(id: String, args: SpeakArgs) {
        val t = tts ?: return
        synchronized(speaking) {
            if (args.lang.startsWith("ar", ignoreCase = true) &&
                t.setLanguage(Locale.forLanguageTag(args.lang)) < TextToSpeech.LANG_AVAILABLE) {
                sentences.remove(id)
                speaking.remove(id)?.reject("Arabic speech is not installed. Install an Arabic voice in Android Text-to-speech settings, then try again.")
                return
            }
            choose(t, Locale.forLanguageTag(args.lang), args.male)
            t.setSpeechRate(args.rate.coerceIn(0.5f, 2f))
            sentences[id] = args to using
            if (t.speak(args.text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) failed(id)
        }
    }

    private fun failed(id: String) {
        val (args, voice) = sentences.remove(id) ?: return finish(id)
        if (voice == null || !speaking.containsKey(id)) return finish(id) // the usual voice failed too, or you stopped it
        if (voice.isNetworkConnectionRequired) onlineAgain = System.currentTimeMillis() + 60_000
        else {
            broken.add(voice.name)
            chosen.values.removeAll { it.name == voice.name }
        }
        say(id, args)
    }

    private fun finish(id: String) {
        sentences.remove(id)
        speaking.remove(id)?.resolve()
    }

    private fun iso(l: Locale) = runCatching { l.isO3Language }.getOrDefault(l.language)
    private fun land(l: Locale) = runCatching { l.isO3Country }.getOrDefault(l.country)

    @Command
    fun speak(invoke: Invoke) {
        val args = invoke.parseArgs(SpeakArgs::class.java)
        val t = tts
        if (t == null || !ttsReady) {
            invoke.reject("Text-to-speech is not ready")
            return
        }
        val id = UUID.randomUUID().toString()
        speaking[id] = invoke
        // The phone's Arabic voices are the weak link he hears. Where there is a connection,
        // the Egyptian neural voice speaks instead; if anything about it fails, the phone's
        // own voice says the same sentence rather than leaving silence.
        if (neuralFor(args)) {
            work.execute {
                val voice = if (args.male) NeuralVoice.SHAKIR else NeuralVoice.SALMA
                val wanted = NeuralVoice.parts(args.text).map { NeuralVoice.file(activity, it, voice) }
                // Every piece or none: half a sentence in one voice and half in another is
                // worse than the whole of it on the phone's voice.
                val files = if (wanted.all { it != null }) wanted.filterNotNull() else emptyList()
                activity.runOnUiThread {
                    if (!speaking.containsKey(id)) return@runOnUiThread
                    if (files.isNotEmpty()) {
                        if (!play(id, files, 0, args)) say(id, args)
                        return@runOnUiThread
                    }
                    say(id, args)
                }
            }
            return
        }
        say(id, args)
    }

    /**
     * Whether this sentence is fetched from the neural voice. A long answer used to stay on the
     * phone's own voice so he would not wait for it, but when the phone has no Arabic man's
     * voice that is a woman reading his answer: it comes in pieces instead.
     */
    private fun neuralFor(args: SpeakArgs): Boolean {
        if (!args.neural || !args.lang.startsWith("ar", ignoreCase = true)) return false
        if (!online() || !NeuralVoice.available()) return false
        if (args.text.length <= 400) return true
        return args.text.length <= 2000 && !maleArabic()
    }

    /** Whether the phone itself has an Arabic voice whose name says it is a man's. */
    private fun maleArabic(): Boolean = runCatching {
        val t = tts
        if (t == null || !ttsReady) return@runCatching false
        t.voices.orEmpty().any { it.locale.language == "ar" && VoiceRules.isMale(it.name) == true }
    }.getOrDefault(false)

    /**
     * What the phone can speak Arabic with: whether it has an Arabic voice at all, and whether
     * it has a man's. The page says so once in Arabic when it has none, instead of letting him
     * hear a woman's voice and wonder why he was not told.
     */
    @Command
    fun voice(invoke: Invoke) {
        val out = JSObject()
        val t = tts
        out.put("ready", t != null && ttsReady)
        if (t == null || !ttsReady) return invoke.resolve(out)
        val arabic = runCatching {
            t.voices.orEmpty().filter { it.locale.language == "ar" }
        }.getOrDefault(emptyList())
        val men = arabic.filter { VoiceRules.isMale(it.name) == true }
        out.put("arabic", arabic.isNotEmpty())
        out.put("male", men.isNotEmpty())
        out.put("name", (men.firstOrNull() ?: arabic.firstOrNull())?.name ?: "")
        invoke.resolve(out)
    }

    /** Plays the pieces of one sentence in order; the next starts as the one before it ends. */
    private fun play(id: String, files: List<java.io.File>, index: Int, args: SpeakArgs): Boolean {
        if (!speaking.containsKey(id)) return true // he stopped it
        if (index >= files.size) {
            finish(id)
            return true
        }
        return try {
            player?.release()
            val p = android.media.MediaPlayer()
            player = p
            p.setAudioAttributes(android.media.AudioAttributes.Builder()
                .setUsage(android.media.AudioAttributes.USAGE_ASSISTANT)
                .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SPEECH)
                .build())
            p.setDataSource(files[index].absolutePath)
            p.setVolume(1f, 1f)
            p.setOnCompletionListener {
                it.release()
                if (player === it) player = null
                if (!play(id, files, index + 1, args)) say(id, args)
            }
            p.setOnErrorListener { mp, _, _ ->
                runCatching { mp.release() }
                if (player === mp) player = null
                say(id, args) // the phone's own voice instead of silence
                true
            }
            // prepare() reads the file on the thread that calls it, and that is the UI thread here:
            // a slow read froze the page in the middle of a sentence. Prepare off it and start when
            // the file is ready; a file that cannot be prepared arrives at onError above, so the
            // fallback to the phone's own voice is the same as before.
            p.setOnPreparedListener { mp ->
                if (player !== mp || !speaking.containsKey(id)) {
                    runCatching { mp.release() }
                    if (player === mp) player = null
                    return@setOnPreparedListener
                }
                runCatching { mp.start() }.onFailure {
                    runCatching { mp.release() }
                    if (player === mp) player = null
                    say(id, args)
                }
            }
            p.prepareAsync()
            true
        } catch (e: Throwable) {
            runCatching { player?.release() }
            player = null
            false
        }
    }

    private fun online(): Boolean = runCatching {
        val cm = activity.getSystemService(android.content.Context.CONNECTIVITY_SERVICE) as android.net.ConnectivityManager
        cm.activeNetwork != null && cm.getNetworkCapabilities(cm.activeNetwork)
            ?.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_INTERNET) == true
    }.getOrDefault(false)

    @Command
    fun stop(invoke: Invoke) {
        activity.runOnUiThread {
            recognizer?.cancel()
            answer(pending, "") // the page stops waiting too
        }
        runCatching { player?.stop(); player?.release() }
        player = null
        tts?.stop()
        speaking.values.forEach { it.resolve() }
        speaking.clear()
        invoke.resolve()
    }

    @Command
    fun qr(invoke: Invoke) {
        val args = invoke.parseArgs(QrArgs::class.java)
        val gray = Base64.decode(args.gray, Base64.DEFAULT)
        val w = args.width
        if (w <= 0 || gray.size < w || gray.size > 4_000_000) return invoke.reject("Bad picture")
        val h = gray.size / w
        val out = JSObject()
        val picture = PlanarYUVLuminanceSource(gray, w, h, 0, 0, w, h, false)
        out.put("text", try {
            QRCodeReader().decode(BinaryBitmap(HybridBinarizer(picture))).text
        } catch (_: ReaderException) {
            "" // no code in this picture
        })
        invoke.resolve(out)
    }

    override fun onDestroy() {
        recognizer?.destroy()
        tts?.shutdown()
        super.onDestroy()
    }
}
