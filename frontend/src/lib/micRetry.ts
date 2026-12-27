/**
 * How the phone's one-sentence recognizer is reopened. Android's SpeechRecognizer ends every
 * turn: silence and "no match" are normal ends, so the page opens it again. A recognizer that
 * comes back empty must not be reopened in a tight loop (that keeps the phase on "listening"
 * while nothing is being heard, and fights another app for the microphone), so each silent
 * turn waits longer than the one before it, up to a ceiling. An empty turn that comes back
 * almost instantly was not a person being quiet: the service refused (ERROR_CLIENT) or the
 * microphone is held elsewhere, and after a few of those in a row the loop stops instead.
 */
export const FIRST_PAUSE_MS = 300;
export const LONGEST_PAUSE_MS = 5_000;
/** An empty turn that returns faster than this was not a person being quiet. */
export const INSTANT_EMPTY_MS = 700;
/** This many instant empties in a row: the microphone is not working, not silent. */
export const INSTANT_EMPTIES_BEFORE_STOP = 5;

/** The wait before reopening the mic after `empties` silent turns in a row: 300, 600, … 5 s. */
export function emptyTurnDelay(empties: number): number {
  const n = Math.min(Math.max(Math.trunc(empties) || 1, 1), 6);
  return Math.min(FIRST_PAUSE_MS * 2 ** (n - 1), LONGEST_PAUSE_MS);
}

/** Whether an empty turn came back too fast to be silence. */
export function instantEmpty(tookMs: number): boolean {
  return tookMs < INSTANT_EMPTY_MS;
}
