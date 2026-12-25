package com.atrees.phone

/**
 * Matching what he says to what is installed.
 *
 * The launcher labels on an Arabic phone are a mix: WhatsApp, TikTok, Facebook, and
 * sometimes the Arabic name. What he says is Arabic either way. Plain string equality
 * found only the lucky ones, so an app he can see on his own screen came back as "not
 * installed" - which is a denial, not an answer.
 *
 * Everything here is pure so it can be tested without a phone.
 */
object AppNames {

    /** Letters Arabic speech and Arabic labels disagree about, plus the ال people glue on. */
    fun fold(raw: String): String = raw.trim().lowercase()
        .replace("\u0640", "")
        .replace(Regex("[\\u064B-\\u065F]"), "")
        .replace(Regex("[أإآٱ]"), "ا")
        .replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
        .replace(Regex("^ال"), "")
        .replace(Regex("\\s+"), " ")
        .trim()

    /**
     * The name he says, folded, to the package it means. Only apps whose Arabic name is not
     * their label need an entry; everything else is matched on the label itself.
     */
    val ALIASES: Map<String, String> = mapOf(
        "واتساب" to "com.whatsapp",
        "واتس اب" to "com.whatsapp",
        "وتساب" to "com.whatsapp",
        "whatsapp" to "com.whatsapp",
        "فيس بوك" to "com.facebook.katana",
        "فيسبوك" to "com.facebook.katana",
        "facebook" to "com.facebook.katana",
        "ماسنجر" to "com.facebook.orca",
        "مسنجر" to "com.facebook.orca",
        "messenger" to "com.facebook.orca",
        "انستجرام" to "com.instagram.android",
        "انستقرام" to "com.instagram.android",
        "انستا" to "com.instagram.android",
        "instagram" to "com.instagram.android",
        "تيك توك" to "com.zhiliaoapp.musically",
        "تيكتوك" to "com.zhiliaoapp.musically",
        "tik tok" to "com.zhiliaoapp.musically",
        "tiktok" to "com.zhiliaoapp.musically",
        "يوتيوب" to "com.google.android.youtube",
        "youtube" to "com.google.android.youtube",
        "تيليجرام" to "org.telegram.messenger",
        "تلجرام" to "org.telegram.messenger",
        "telegram" to "org.telegram.messenger",
        "سناب" to "com.snapchat.android",
        "سناب شات" to "com.snapchat.android",
        "snapchat" to "com.snapchat.android",
        "تويتر" to "com.twitter.android",
        "اكس" to "com.twitter.android",
        "twitter" to "com.twitter.android",
        "جيميل" to "com.google.android.gm",
        "gmail" to "com.google.android.gm",
        "خرايط" to "com.google.android.apps.maps",
        "خرايط جوجل" to "com.google.android.apps.maps",
        "جوجل ماب" to "com.google.android.apps.maps",
        "maps" to "com.google.android.apps.maps",
        "يوتيوب ميوزيك" to "com.google.android.apps.youtube.music",
        "سبوتيفاي" to "com.spotify.music",
        "spotify" to "com.spotify.music",
        "كاميرا" to "camera",
        "جيمنج" to "com.google.android.play.games",
        "بلاي ستور" to "com.android.vending",
        "play store" to "com.android.vending",
        "اعدادات" to "settings",
    )

    /** Smallest number of single-character edits that turn a into b. */
    fun distance(a: String, b: String): Int {
        if (a == b) return 0
        if (a.isEmpty()) return b.length
        if (b.isEmpty()) return a.length
        var prev = IntArray(b.length + 1) { it }
        var cur = IntArray(b.length + 1)
        for (i in 1..a.length) {
            cur[0] = i
            for (j in 1..b.length) {
                val cost = if (a[i - 1] == b[j - 1]) 0 else 1
                cur[j] = minOf(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
            }
            val t = prev; prev = cur; cur = t
        }
        return prev[b.length]
    }

    /**
     * How a Latin name sounds in an Egyptian mouth, written in Arabic letters. This is what
     * lets «ديليفرو» find Deliveroo and «اوبر» find Uber without an entry for every app on
     * the phone: the label itself is transliterated and compared.
     */
    fun arabicReading(latin: String): String {
        var t = latin.lowercase()
        val pairs = listOf(
            "th" to "ث", "sh" to "ش", "ch" to "تش", "kh" to "خ", "gh" to "غ", "ph" to "ف",
            "ck" to "ك", "qu" to "كو", "oo" to "و", "ee" to "ي", "ou" to "و", "ai" to "اي",
        )
        for ((a, b) in pairs) t = t.replace(a, b)
        val one = mapOf(
            'a' to "ا", 'b' to "ب", 'c' to "ك", 'd' to "د", 'e' to "ي", 'f' to "ف", 'g' to "ج",
            'h' to "ه", 'i' to "ي", 'j' to "ج", 'k' to "ك", 'l' to "ل", 'm' to "م", 'n' to "ن",
            'o' to "و", 'p' to "ب", 'q' to "ك", 'r' to "ر", 's' to "س", 't' to "ت", 'u' to "و",
            'v' to "ف", 'w' to "و", 'x' to "كس", 'y' to "ي", 'z' to "ز",
        )
        val out = StringBuilder()
        for (c in t) {
            val ar = one[c]
            if (ar != null) out.append(ar) else if (c == ' ') out.append(' ')
        }
        return fold(out.toString()).replace(Regex("(.)\\1+"), "$1")
    }

    /** Only the consonants, doubled letters collapsed: the part two spellings usually share. */
    fun skeleton(raw: String): String {
        val f = fold(raw)
            .replace(Regex("[اويىه ]"), "")
            .replace(Regex("(.)\\1+"), "$1")
        return f.ifEmpty { fold(raw) }
    }

    /** How sure the match is, so the answer can say when it guessed. */
    enum class Sure { EXACT, KNOWN, NEAR }

    data class Hit(val label: String, val id: String, val sure: Sure = Sure.EXACT)

    /**
     * The app he means, or null. Exact name first, then the alias table, then a near miss -
     * a recogniser writing «واتس اب» or «انستقرام» should still open the app.
     */
    fun find(spoken: String, apps: List<Hit>): Hit? {
        val want = fold(spoken)
        if (want.length < 2) return null
        apps.firstOrNull { fold(it.label) == want }?.let { return it.copy(sure = Sure.EXACT) }
        // An alias is either a package (com.whatsapp) or a plain word that has to meet the
        // label (camera, settings), because vendors ship their own package names for those.
        fun byAlias(id: String): Hit? =
            apps.firstOrNull { if (id.contains('.')) it.id.startsWith(id) else fold(it.label).startsWith(id) }
        ALIASES[want]?.let { id -> byAlias(id)?.let { return it.copy(sure = Sure.KNOWN) } }
        // One letter off the Arabic name he says («يوتيب» for يوتيوب) is still that app.
        ALIASES.entries
            .map { it to distance(want, it.key) }
            .filter { (entry, d) -> d <= 1 && d < entry.key.length }
            .minByOrNull { it.second }
            ?.let { (entry, _) -> byAlias(entry.value)?.let { return it.copy(sure = Sure.NEAR) } }
        apps.firstOrNull { fold(it.label).replace(" ", "") == want.replace(" ", "") }?.let { return it.copy(sure = Sure.EXACT) }
        apps.firstOrNull { fold(it.label).startsWith("$want ") }?.let { return it.copy(sure = Sure.NEAR) }
        apps.firstOrNull { it.id.substringAfterLast('.').replace("_", "").contains(want) }?.let { return it.copy(sure = Sure.NEAR) }
        // The same name said in Arabic against the Latin label read aloud: «اوبر» for Uber,
        // «ديليفرو» for Deliveroo, «تليجرام» for Telegram - without an entry for each.
        val wantSkel = skeleton(want)
        if (wantSkel.length >= 3) {
            val spoken = apps
                .map { it to distance(wantSkel, skeleton(arabicReading(it.label))) }
                .filter { (hit, d) -> d <= maxOf(1, skeleton(arabicReading(hit.label)).length / 4) }
                .minByOrNull { it.second }
            if (spoken != null) return spoken.first.copy(sure = Sure.NEAR)
        }
        return apps
            .map { it to distance(want, fold(it.label)) }
            .filter { (hit, d) -> d <= 2 && d < fold(hit.label).length }
            .minByOrNull { it.second }
            ?.first?.copy(sure = Sure.NEAR)
    }

    /** The three names closest to what he said, for an answer that helps instead of denying. */
    fun closest(spoken: String, apps: List<Hit>, count: Int = 3): List<String> {
        val want = fold(spoken)
        if (want.isEmpty()) return emptyList()
        // An Arabic name has to be compared with the Arabic names too, not only with the
        // Latin label it belongs to: «انستجرام» is nowhere near the letters of "Instagram".
        fun score(hit: Hit): Int {
            var best = distance(want, fold(hit.label))
            for ((said, id) in ALIASES) {
                val same = if (id.contains('.')) hit.id.startsWith(id) else fold(hit.label).startsWith(id)
                if (same) best = minOf(best, distance(want, said))
            }
            return best
        }
        return apps
            .map { it.label to score(it) }
            .sortedBy { it.second }
            .take(count)
            .filter { it.second <= maxOf(3, want.length / 2) }
            .map { it.first }
    }
}
