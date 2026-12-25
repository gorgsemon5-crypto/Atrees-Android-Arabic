/**
 * Heard text that is Ultron's own recent words coming back through a mic.
 * An echo repeats its words in order, so a heard word counts only inside a run
 * of 3+ consecutive words that Ultron also said in a row (first 4 letters is
 * enough: recognizers mishear a little). Echo = 4+ words, 70% of them in such
 * runs. You reusing a few of its words in your own sentence is not an echo.
 * Same rule as the server's is_own_echo.
 */
/**
 * The same word written two ways: recognition picks أ or ا, ة or ه, and drops or adds
 * the vowels. Without this, an Arabic reply never matches the echo of itself, and the
 * app hears its own voice as you talking over it.
 */
const fold = (word: string) =>
  word
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647');

export function isPastEcho(heard: string, said: string[]): boolean {
  // Any script: Arabic and Hindi words are words too.
  const words = (s: string) => (s.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []).map(fold);
  const h = words(heard);
  const p = words(said.join(' '));
  if (h.length < 4) return false;
  const same = (a: string, b: string) => a === b || (a.length >= 4 && b.startsWith(a.slice(0, 4)));
  const cut = new Array(h.length).fill(false);
  for (let i = 0; i < h.length; i++) {
    for (let j = 0; j < p.length; j++) {
      let k = 0;
      while (i + k < h.length && j + k < p.length && same(h[i + k], p[j + k])) k++;
      if (k >= 3) for (let n = i; n < i + k; n++) cut[n] = true;
    }
  }
  return cut.filter(Boolean).length >= 0.7 * h.length;
}

/**
 * You talking over Ultron (so it should stop): 3+ real words, under 30% of them
 * words it is saying now. Fewer words, or its own voice misheard, keep it talking;
 * "stop"/"wait" are handled separately. Same rule as the desktop app's is_barge_in.
 */
export function isBargeIn(heard: string, speaking: string): boolean {
  const said = (speaking.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []).map(fold);
  const long = (heard.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []).map(fold).filter((w) => w.length > 3);
  const mine = long.filter((w) => said.some((r) => r === w || r.startsWith(w.slice(0, 4))));
  return long.length >= 3 && mine.length < 0.3 * long.length;
}

/**
 * A reply of 1-2 words ("yes", "stop", "cancel it") is too short to tell whose voice
 * it is: its clip is mostly room noise or Ultron's own last words, which made voice ID
 * reject the owner's "yes" while "I said yes" passed. Counted by the recognized
 * words, not the audio, so background noise can't make it look longer.
 */
export function tooShortToJudge(heard: string): boolean {
  return (heard.match(/[\p{L}\p{N}']+/gu) ?? []).length <= 2;
}
