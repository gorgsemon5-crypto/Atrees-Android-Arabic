package com.atrees.phone

import android.content.Context
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import java.io.File
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * The Egyptian neural voice: Microsoft's ar-EG voices, the only ones that sound like a
 * person rather than a form being read, fetched from the read-aloud endpoint the Edge
 * browser uses. No key, no account, and no promise from Microsoft that this endpoint
 * stays open, which is why every failure here falls back to the phone's own voice
 * instead of leaving him with silence.
 *
 * Nothing is sent but the sentence to speak.
 */
object NeuralVoice {
    const val SALMA = "ar-EG-SalmaNeural"
    const val SHAKIR = "ar-EG-ShakirNeural"

    private const val TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4"
    /** Anything shorter than this is an empty answer, not a spoken sentence. */
    private const val MIN_AUDIO = 600
    /** What the endpoint takes in one go, and what one piece is cut to. */
    private const val PIECE = 380
    private const val ORIGIN = "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold"
    private const val AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
        "(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0"

    /** After a failure the phone's own voice speaks for ten minutes instead of making him wait again. */
    @Volatile
    private var offlineUntil = 0L

    fun available(): Boolean = System.currentTimeMillis() >= offlineUntil

    private val client = OkHttpClient.Builder()
        .connectTimeout(6, TimeUnit.SECONDS)
        .readTimeout(15, TimeUnit.SECONDS)
        .build()

    /** A spoken sentence as an mp3 on disk, cached by voice and text so a repeat costs nothing. */
    fun file(context: Context, text: String, voice: String): File? {
        val key = MessageDigest.getInstance("SHA-256")
            .digest("$voice|$text".toByteArray())
            .joinToString("") { "%02x".format(it) }
        val dir = File(context.cacheDir, "voice")
        val out = File(dir, "$key.mp3")
        if (out.exists() && out.length() > MIN_AUDIO) return out
        dir.mkdirs()
        val audio = speak(text, voice) ?: return null
        if (audio.size < MIN_AUDIO) return null
        return runCatching { out.writeBytes(audio); out }.getOrNull()
    }

    /**
     * A long sentence as pieces the endpoint will take. It is cut where a sentence ends when
     * there is one inside the piece, and on a space when there is not; a short last piece is
     * folded into the one before it, because a single word can come back as no audio at all.
     */
    fun parts(text: String, max: Int = PIECE): List<String> {
        val out = mutableListOf<String>()
        val piece = StringBuilder()
        fun cut() {
            val s = piece.toString().trim()
            piece.setLength(0)
            if (s.isNotEmpty()) out.add(s)
        }
        for (ch in text) {
            piece.append(ch)
            if (piece.length < max) continue
            val s = piece.toString()
            val end = s.indexOfLast { it == '.' || it == '!' || it == '?' || it == '…' || it == '؟' || it == '।' || it == '\n' }
            if (end > 0) {
                out.add(s.substring(0, end + 1).trim())
                piece.setLength(0)
                piece.append(s.substring(end + 1).trim())
            } else {
                val space = s.lastIndexOf(' ')
                val at = if (space > 0) space else s.length
                out.add(s.substring(0, at).trim())
                piece.setLength(0)
                piece.append(s.substring(at).trim())
            }
        }
        cut()
        val merged = out.filter { it.isNotEmpty() }.toMutableList()
        if (merged.size > 1 && merged.last().length < 40) {
            val tail = merged.removeAt(merged.size - 1)
            merged[merged.size - 1] = merged[merged.size - 1] + " " + tail
        }
        return merged.ifEmpty { listOf(text) }
    }

    private fun stamp(): String {
        val f = SimpleDateFormat("EEE MMM dd yyyy HH:mm:ss 'GMT+0000 (Coordinated Universal Time)'", Locale.US)
        f.timeZone = TimeZone.getTimeZone("UTC")
        return f.format(Date())
    }

    private fun speak(text: String, voice: String): ByteArray? {
        val id = UUID.randomUUID().toString().replace("-", "")
        val url = "wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1" +
            "?TrustedClientToken=$TOKEN&ConnectionId=$id"
        val request = Request.Builder().url(url)
            .addHeader("Origin", ORIGIN)
            .addHeader("User-Agent", AGENT)
            .addHeader("Pragma", "no-cache")
            .addHeader("Cache-Control", "no-cache")
            .build()
        val chunks = java.io.ByteArrayOutputStream()
        val done = CountDownLatch(1)
        val failed = java.util.concurrent.atomic.AtomicBoolean(false)

        val listener = object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                val config = "X-Timestamp:${stamp()}\r\n" +
                    "Content-Type:application/json; charset=utf-8\r\n" +
                    "Path:speech.config\r\n\r\n" +
                    """{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}"""
                webSocket.send(config)
                val ssml = "X-RequestId:$id\r\n" +
                    "Content-Type:application/ssml+xml\r\n" +
                    "X-Timestamp:${stamp()}Z\r\n" +
                    "Path:ssml\r\n\r\n" +
                    "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='ar-EG'>" +
                    "<voice name='$voice'><prosody pitch='+0Hz' rate='+0%' volume='+0%'>" +
                    escape(text) + "</prosody></voice></speak>"
                webSocket.send(ssml)
            }

            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                val data = bytes.toByteArray()
                if (data.size < 2) return
                val headerLength = ((data[0].toInt() and 0xff) shl 8) or (data[1].toInt() and 0xff)
                if (data.size <= headerLength + 2) return
                val header = String(data, 2, headerLength)
                if (header.contains("Path:audio")) chunks.write(data, headerLength + 2, data.size - headerLength - 2)
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                if (text.contains("Path:turn.end")) {
                    webSocket.close(1000, null)
                    done.countDown()
                }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                failed.set(true)
                done.countDown()
            }
        }

        val socket = client.newWebSocket(request, listener)
        return try {
            if (!done.await(8, TimeUnit.SECONDS) || failed.get()) { offlineUntil = System.currentTimeMillis() + 10 * 60_000; null } else chunks.toByteArray()
        } catch (e: InterruptedException) {
            null
        } finally {
            runCatching { socket.cancel() }
        }
    }

    private fun escape(text: String): String = text
        .replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
}
