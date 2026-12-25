fn main() {
    // Newer phones use 16 KB memory pages; the NDK we build with (27) still links for 4 KB.
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("android") {
        println!("cargo:rustc-link-arg=-Wl,-z,max-page-size=16384");
    }
    // The plugins live in this app (Kotlin, one class each): every command the page calls has to
    // be declared here, or Android refuses the call and the page sees nothing happen. The four
    // plugins renamed to atrees* in the rebrand were missing from this list, which is why the
    // floating orb page answered no taps at all: every call it made was refused.
    let plugin = |commands: &'static [&'static str]| {
        tauri_build::InlinedPlugin::new()
            .commands(commands)
            .default_permission(tauri_build::DefaultPermissionRule::AllowAllCommands)
    };
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .plugin("ultronvoice", plugin(&["listen", "speak", "stop", "qr", "voice"]))
            .plugin(
                "ultronbrain",
                plugin(&[
                    "cloud",
                    "aistop",
                    "gemma",
                    "gemmawarm",
                    "gemmaget",
                    "gemmastatus",
                    "gemmadelete",
                    "open",
                    "paste",
                    "vaultget",
                    "vaultset",
                    "lastcrash",
                ]),
            )
            .plugin("ultronpilot", plugin(&["state", "allow", "fly", "halt", "shot", "closeapp"]))
            .plugin("ultroncommand", plugin(&["run", "lookup"]))
            .plugin("ultronupdate", plugin(&["state", "get", "install", "patch"]))
            .plugin("atreesorb", plugin(&["status", "ask", "show", "hide", "setState", "setLevel"]))
            .plugin("atreestermux", plugin(&["status", "open", "settings", "run", "tools"]))
            .plugin("atreessite", plugin(&["check"]))
            .plugin("atreesrunner", plugin(&["run", "output", "install"])),
    )
    .expect("tauri build");
}
