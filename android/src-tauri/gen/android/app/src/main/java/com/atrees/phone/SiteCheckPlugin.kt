package com.atrees.phone

import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL
import java.util.concurrent.Executors
import java.util.regex.Pattern

@InvokeArg
class SiteArgs {
    var url: String = ""
}

/**
 * «افحص موقعي»: checks a site the way a visitor on a phone meets it.
 *
 * Only the address he gives is read, and only the pages on that same site - nothing else is
 * touched, nothing is stored, and no key or paid service is involved.
 */
@TauriPlugin
class SiteCheckPlugin(private val activity: android.app.Activity) : Plugin(activity) {
    private val pool = Executors.newSingleThreadExecutor()

    private data class Page(val code: Int, val ms: Long, val bytes: Int, val body: String, val finalUrl: String)

    private fun fetch(url: String, timeout: Int = 12000): Page? = try {
        val start = System.currentTimeMillis()
        val c = (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = timeout
            readTimeout = timeout
            instanceFollowRedirects = true
            requestMethod = "GET"
            setRequestProperty("User-Agent", "Atrees/1.0 (site check)")
        }
        val code = c.responseCode
        val text = (if (code in 200..299) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText().take(400_000) } ?: ""
        Page(code, System.currentTimeMillis() - start, c.contentLengthLong.takeIf { it > 0 }?.toInt() ?: text.length, text, c.url.toString())
    } catch (e: Exception) {
        null
    } finally {
        // nothing to close: the streams above are closed by use{}
    }

    @Command
    fun check(invoke: Invoke) {
        val a: SiteArgs = invoke.parseArgs(SiteArgs::class.java)
        val raw = a.url.trim()
        if (raw.isBlank()) {
            invoke.reject("empty")
            return
        }
        pool.execute {
            val withScheme = if (raw.startsWith("http://") || raw.startsWith("https://")) raw else "https://$raw"
            val home = fetch(withScheme)
            if (home == null) {
                val o = JSObject()
                o.put("ok", false)
                o.put("reason", "unreachable")
                o.put("url", withScheme)
                invoke.resolve(o)
                return@execute
            }
            val findings = JSArray()
            fun add(kind: String, ok: Boolean, text: String) {
                val f = JSObject()
                f.put("kind", kind)
                f.put("ok", ok)
                f.put("text", text)
                findings.put(f)
            }
            val https = home.finalUrl.startsWith("https://")
            add("https", https, if (https) "المتصفح بيفتح الموقع بأمان (https)" else "الموقع مش على https، والمتصفح بيحذّر الزائر")
            add("status", home.code in 200..299, "الرد ${home.code}")
            add("speed", home.ms < 2500, "الصفحة الرئيسية ردّت في ${home.ms} مللي ثانية")
            val title = Regex("<title[^>]*>(.*?)</title>", RegexOption.DOT_MATCHES_ALL).find(home.body)?.groupValues?.get(1)?.trim().orEmpty()
            add("title", title.isNotEmpty(), if (title.isNotEmpty()) "عنوان الصفحة: $title" else "مفيش عنوان للصفحة، وده بيضر البحث والزائر")
            val viewport = home.body.contains("name=\"viewport\"", ignoreCase = true)
            add("mobile", viewport, if (viewport) "الموقع بيقول للموبايل يظبط العرض" else "مفيش إعداد عرض للموبايل، فالتليفون هيصغّر الصفحة")
            val imgs = Regex("<img\\b[^>]*>", RegexOption.IGNORE_CASE).findAll(home.body).toList()
            val noAlt = imgs.count { !it.value.contains("alt=", ignoreCase = true) }
            add("images", imgs.isEmpty() || noAlt == 0, if (imgs.isEmpty()) "مفيش صور في الصفحة الرئيسية" else "من ${imgs.size} صورة، $noAlt من غير وصف")
            val size = home.bytes
            add("size", size < 2_500_000, "حجم الصفحة ${size / 1024} كيلوبايت")

            // A handful of the site's own links, so "the site is up" means more than the home page.
            val host = try { URI(home.finalUrl).host } catch (_: Exception) { "" }
            val links = Regex("href=\"([^\"]+)\"", RegexOption.IGNORE_CASE).findAll(home.body)
                .map { it.groupValues[1] }
                .filter { it.startsWith("/") || (host.isNotEmpty() && it.contains(host)) }
                .map { if (it.startsWith("/")) "https://$host$it" else it }
                .distinct()
                .take(8)
                .toList()
            var broken = 0
            for (l in links) {
                val p = fetch(l, 8000) ?: run { broken++; null }
                if (p != null && p.code !in 200..299 && p.code != 401 && p.code != 403) broken++
            }
            add("links", links.isEmpty() || broken == 0, if (links.isEmpty()) "مفيش لينكات داخلية أفحصها" else "فحصت ${links.size} صفحة من الموقع، $broken مش رادة")

            val o = JSObject()
            o.put("ok", true)
            o.put("url", home.finalUrl)
            o.put("findings", findings)
            o.put("checkedAt", System.currentTimeMillis())
            invoke.resolve(o)
        }
    }
}
