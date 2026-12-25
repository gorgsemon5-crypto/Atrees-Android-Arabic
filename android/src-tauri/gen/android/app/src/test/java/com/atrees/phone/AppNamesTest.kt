package com.atrees.phone

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.assertNull
import org.junit.Test

class AppNamesTest {
    private val phone = listOf(
        AppNames.Hit("WhatsApp", "com.whatsapp"),
        AppNames.Hit("TikTok", "com.zhiliaoapp.musically"),
        AppNames.Hit("Facebook", "com.facebook.katana"),
        AppNames.Hit("Instagram", "com.instagram.android"),
        AppNames.Hit("YouTube", "com.google.android.youtube"),
        AppNames.Hit("Telegram", "org.telegram.messenger"),
        AppNames.Hit("Camera", "com.sec.android.app.camera"),
        AppNames.Hit("Clock", "com.sec.android.app.clockpackage"),
    )

    @Test fun foldsTheLettersArabicSpellingDisagreesAbout() {
        assertEquals(AppNames.fold("إعدادات"), AppNames.fold("اعدادات"))
        assertEquals(AppNames.fold("انستقرام"), "انستقرام")
        assertEquals(AppNames.fold("الواتساب"), "واتساب")
        assertEquals(AppNames.fold("تيك  توك"), "تيك توك")
    }

    @Test fun theLatinLabelIsFoundByItsOwnName() {
        assertEquals("com.whatsapp", AppNames.find("WhatsApp", phone)?.id)
        assertEquals("com.google.android.youtube", AppNames.find("يوتيوب", phone)?.id)
    }

    @Test fun theArabicNameFindsTheLatinLabel() {
        assertEquals("com.whatsapp", AppNames.find("واتساب", phone)?.id)
        assertEquals("com.zhiliaoapp.musically", AppNames.find("تيك توك", phone)?.id)
        assertEquals("com.facebook.katana", AppNames.find("فيس بوك", phone)?.id)
        assertEquals("com.instagram.android", AppNames.find("انستقرام", phone)?.id)
        assertEquals("org.telegram.messenger", AppNames.find("تلجرام", phone)?.id)
        // A word, not a package: the vendor's camera package name is its own.
        assertEquals("com.sec.android.app.camera", AppNames.find("كاميرا", phone)?.id)
    }

    @Test fun aNearMissStillOpensTheApp() {
        // How a recogniser writes it, not how it is spelled.
        assertEquals("com.instagram.android", AppNames.find("انستجرام", phone)?.id)
        assertEquals("com.whatsapp", AppNames.find("واتس اب", phone)?.id)
        assertEquals("com.google.android.youtube", AppNames.find("يوتيب", phone)?.id)
    }

    @Test fun somethingThatIsNotAnAppIsNotForced() {
        assertNull(AppNames.find("الباب", phone))
        assertNull(AppNames.find("x", phone))
    }

    @Test fun whenNothingMatchesItNamesTheClosest() {
        val near = AppNames.closest("انستجرام", phone)
        assertEquals("Instagram", near.first())
        // Only names that are genuinely close: a list of unrelated apps helps nobody.
        assertTrue(near.size in 1..3)
    }

    @Test fun editDistanceIsTheUsualOne() {
        assertEquals(0, AppNames.distance("واتساب", "واتساب"))
        assertEquals(1, AppNames.distance("واتساب", "واتس اب"))
        assertEquals(3, AppNames.distance("كتاب", "مكتبة"))
    }
}
