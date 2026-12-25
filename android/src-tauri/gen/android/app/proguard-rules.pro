# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile
# Gemma: its native code looks these classes up by name.
-keep class com.google.ai.edge.litertlm.** { *; }

# The Tauri runtime, the WebView bridge and the plugins are looked up by name from
# Java, Kotlin, JavaScript and Rust. If minification is ever turned back on, these
# rules are what stops the app closing the moment it opens.
-keep class app.tauri.** { *; }
-keep class com.atrees.phone.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
-keepattributes *Annotation*
-keep class com.google.ai.edge.litertlm.** { *; }
