//! Open Ultron for Android. The HUD (frontend/) does the work; this shell adds
//! the phone's own speech recognizer and voice (VoicePlugin.kt), since Android's
//! WebView has no Web Speech API.

use tauri::plugin::{Builder, TauriPlugin};
use tauri::Runtime;

/// The Android package the Kotlin plugins live in. Tauri looks them up by this
/// name at startup, so it has to match the Gradle namespace exactly: when the app
/// was renamed to Atrees the Kotlin moved to com.atrees.phone and these strings
/// did not, which is why the app closed the instant it opened.
#[cfg(target_os = "android")]
const ANDROID_PACKAGE: &str = "com.atrees.phone";

fn voice<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("ultronvoice")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin(ANDROID_PACKAGE, "VoicePlugin")?;
            Ok(())
        })
        .build()
}

/// The phone's own brain: Gemma on the phone, and AI services a web page can't call.
fn brain<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("ultronbrain")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin(ANDROID_PACKAGE, "BrainPlugin")?;
            Ok(())
        })
        .build()
}

/// Pilot: does things in other apps for you, once Android's Accessibility switch is on.
fn pilot<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("ultronpilot")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin(ANDROID_PACKAGE, "PilotPlugin")?;
            Ok(())
        })
        .build()
}

/// Instant commands that need no AI: open an app, alarms, timers, music, volume, flashlight.
fn command<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("ultroncommand")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin(ANDROID_PACKAGE, "CommandPlugin")?;
            Ok(())
        })
        .build()
}

/// Ultron's own updates: download a new version from this project's releases, open Android's installer.
fn update<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("ultronupdate")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin(ANDROID_PACKAGE, "UpdatePlugin")?;
            Ok(())
        })
        .build()
}

/// The orb: a small window over other apps, and the state the app pushes into it.
fn orb<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("atreesorb")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin(ANDROID_PACKAGE, "OrbPlugin")?;
            Ok(())
        })
        .build()
}

/// The Termux bridge: real work on the phone, through the terminal app he installs himself.
fn termux<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("atreestermux")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin(ANDROID_PACKAGE, "TermuxPlugin")?;
            Ok(())
        })
        .build()
}

/// «افحص موقعي»: reads his own site the way a phone visitor meets it.
fn site<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("atreessite")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin(ANDROID_PACKAGE, "SiteCheckPlugin")?;
            Ok(())
        })
        .build()
}

/// Security work on the domains he has declared his own, through Termux.
fn security<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("atreessecurity")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin(ANDROID_PACKAGE, "SecurityPlugin")?;
            Ok(())
        })
        .build()
}

/// The command runner: his command, run as given, with the real output and exit code back.
fn runner<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("atreesrunner")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin(ANDROID_PACKAGE, "RunnerPlugin")?;
            Ok(())
        })
        .build()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(voice())
        .plugin(brain())
        .plugin(pilot())
        .plugin(command())
        .plugin(update())
        .plugin(orb())
        .plugin(termux())
        .plugin(site())
        .plugin(security())
        .plugin(runner())
        .run(tauri::generate_context!())
        .expect("error while running Ultron");
}
