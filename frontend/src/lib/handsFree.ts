export type AutoStartMicInput = {
  autoListen: boolean;
  tourOpen: boolean;
  onPhone: boolean;
  alreadyAttempted: boolean;
  micActive: boolean;
};

/**
 * Decide whether the HUD should automatically open the microphone on mount or
 * when returning from the onboarding tour. Uses `alreadyAttempted` so a manual
 * mute/stop by the user is respected for the rest of the session.
 */
export function shouldAutoStartMic({
  autoListen,
  tourOpen,
  alreadyAttempted,
  micActive,
}: AutoStartMicInput): boolean {
  if (!autoListen) return false;
  // Android uses its native SpeechRecognizer (the Web Speech API is absent in WebView).
  // The caller owns the platform-specific start path, so phone view is not a reason to skip it.
  if (tourOpen || alreadyAttempted || micActive) return false;
  return true;
}

/**
 * Standby hint shown in the empty transcript area so new users know how to
 * talk either by hotkey/orb or with Hands-free enabled.
 */
export function transcriptStandbyHint(autoListen: boolean, wakeWord: boolean): string {
  if (autoListen) {
    return wakeWord
      ? 'Hands-free is on — say “Atrees”, then speak. You can also press Space or type below.'
      : 'Hands-free is on — speak anytime without pressing Space. You can also type below.';
  }
  return 'Press Space, tap the core, or enable Hands-free to speak. You can also type below.';
}
