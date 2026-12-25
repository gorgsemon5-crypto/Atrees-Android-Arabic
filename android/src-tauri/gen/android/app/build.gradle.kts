import java.util.Properties
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("rust")
}

// One stable signing key for every build, so a new APK installs over the old one
// instead of asking for an uninstall (which would throw away his keys and settings).
// The keystore is committed to this repository on purpose: it is a debug key, not a
// Play key, and it must never be used to publish a release.
val atreesKeystore: String? = System.getenv("ATREES_KEYSTORE")
val hasAtreesKeystore: Boolean = !atreesKeystore.isNullOrBlank() && file(atreesKeystore).exists()

val tauriProperties = Properties().apply {
    val propFile = file("tauri.properties")
    if (propFile.exists()) {
        propFile.inputStream().use { load(it) }
    }
}

android {
    compileSdk = 36
    namespace = "com.atrees.phone"
    defaultConfig {
        manifestPlaceholders["usesCleartextTraffic"] = "false"
        applicationId = "com.atrees.phone"
        minSdk = 24
        targetSdk = 36
        // The build number is derived from the version name unless Tauri writes one, so it can
        // never stay at 1 for every release again - a phone refuses an "update" that is not newer,
        // and that is exactly what the in-app updater did until now. 1.0.16 -> 10016.
        val appVersion = tauriProperties.getProperty("tauri.android.versionName", "1.0")
        val versionParts = appVersion.split('.')
        val derivedCode = (versionParts.getOrNull(0)?.toIntOrNull() ?: 1) * 10_000 +
            (versionParts.getOrNull(1)?.toIntOrNull() ?: 0) * 100 +
            (versionParts.getOrNull(2)?.toIntOrNull() ?: 0)
        versionName = appVersion
        versionCode = tauriProperties.getProperty("tauri.android.versionCode", "").toIntOrNull() ?: derivedCode
    }
    signingConfigs {
        if (hasAtreesKeystore) {
            create("atrees") {
                storeFile = file(atreesKeystore!!)
                storePassword = System.getenv("ATREES_STORE_PASSWORD") ?: "atrees"
                keyAlias = System.getenv("ATREES_KEY_ALIAS") ?: "atrees"
                keyPassword = System.getenv("ATREES_KEY_PASSWORD") ?: "atrees"
            }
        }
    }
    buildTypes {
        getByName("debug") {
            if (hasAtreesKeystore) signingConfig = signingConfigs.getByName("atrees")
            manifestPlaceholders["usesCleartextTraffic"] = "true"
            isDebuggable = true
            isJniDebuggable = true
            isMinifyEnabled = false
            packaging {
                jniLibs.keepDebugSymbols.add("*/arm64-v8a/*.so")
                jniLibs.keepDebugSymbols.add("*/armeabi-v7a/*.so")
                jniLibs.keepDebugSymbols.add("*/x86/*.so")
                jniLibs.keepDebugSymbols.add("*/x86_64/*.so")
            }
        }
        getByName("release") {
            // Same key as the debug build: a release APK signed with it installs over the
            // one already on his phone instead of demanding an uninstall first.
            if (hasAtreesKeystore) signingConfig = signingConfigs.getByName("atrees")
            // The phone talks to his PC over the local network as well as Tailscale, so the
            // release build allows the same traffic the debug build does.
            manifestPlaceholders["usesCleartextTraffic"] = "true"
            // A minified build closed on the phone the moment it opened: R8 strips
            // what the Tauri runtime, the WebView bridge and the plugins look up by
            // name at runtime, and the debug build (unminified) is the only one that
            // has ever run. Until the shrunk build is proven on a device, the release
            // type is left unminified: a bigger APK that opens beats a small one that
            // closes. The size win stays in the per-ABI split and the stripped native
            // library.
            isMinifyEnabled = false
            isShrinkResources = false
            proguardFiles(
                *fileTree(".") {
                  include("**/*.pro")
                  exclude("build/**")
                }.files.toTypedArray()
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
    buildFeatures {
        buildConfig = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_1_8
    }
}

rust {
    rootDirRel = "../../../"
}

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.lifecycle:lifecycle-process:2.10.0")
    implementation("com.google.zxing:core:3.5.3") // reads the PC's link code
    // The Egyptian neural voice is fetched over a WebSocket; the phone's own voices stay
    // as the offline floor when this fails.
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    // Gemma on the phone. 0.17+ needs a newer Kotlin than this project has.
    implementation("com.google.ai.edge.litertlm:litertlm-android:0.21.0")
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test.ext:junit:1.1.4")
    androidTestImplementation("androidx.test.espresso:espresso-core:3.5.0")
}

apply(from = file("tauri.build.gradle.kts"))
