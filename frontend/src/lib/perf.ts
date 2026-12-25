/**
 * What the phone actually does, measured on the phone.
 *
 * Nothing here guesses: these are the numbers a fix has to be aimed by, taken from the device
 * that feels slow. They are cheap - a few timestamps and a rolling frame window - and they are
 * shown in About, in one line, so he can read them out or send them on.
 */

const started = typeof performance !== 'undefined' ? performance.now() : 0;

let firstScreen: number | null = null;
let spokenAt: number | null = null;
let answerAfter = 0;
let answerMs: number | null = null;

const frames: number[] = [];
let last = 0;
let watching = false;

/** The HUD is on screen: that is the number he waits for when he opens the app. */
export function markFirstScreen(): void {
  if (firstScreen === null) firstScreen = performance.now();
  watchFrames();
}

/** He finished talking: the clock for "how long until it starts answering" starts here. */
export function markHeard(): void {
  spokenAt = performance.now();
}

/** The first sound of the answer. */
export function markAnswered(): void {
  if (spokenAt === null) return;
  const ms = performance.now() - spokenAt;
  answerAfter = answerMs === null ? ms : Math.round(answerMs * 0.6 + ms * 0.4);
  answerMs = answerAfter;
  spokenAt = null;
}

/** Frame pacing while the page is visible: the orb's cost, as the phone feels it. */
function watchFrames(): void {
  if (watching || typeof requestAnimationFrame === 'undefined') return;
  watching = true;
  const tick = (now: number) => {
    if (document.visibilityState === 'visible') {
      if (last) {
        const dt = now - last;
        if (dt > 0 && dt < 1000) {
          frames.push(dt);
          if (frames.length > 180) frames.shift();
        }
      }
      last = now;
    } else {
      last = 0;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const pct = (list: number[], p: number) => {
  if (!list.length) return 0;
  const sorted = [...list].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
};

export type Perf = { startMs: number; screenMs: number | null; answerMs: number | null; frameMs: number; slowFrames: number };

export function perf(): Perf {
  return {
    startMs: Math.round(started),
    screenMs: firstScreen === null ? null : Math.round(firstScreen),
    answerMs: answerMs === null ? null : Math.round(answerMs),
    frameMs: Math.round(pct(frames, 0.5) * 10) / 10,
    slowFrames: frames.filter((d) => d > 33).length,
  };
}

/** One line, in Arabic, that says what the phone is doing - for About, and for him to send on. */
export function perfLine(arabic = true): string {
  const p = perf();
  const screen = p.screenMs === null ? '—' : `${(p.screenMs / 1000).toFixed(1)} ث`;
  const answer = p.answerMs === null ? '—' : `${(p.answerMs / 1000).toFixed(1)} ث`;
  const fps = p.frameMs ? Math.round(1000 / p.frameMs) : 0;
  return arabic
    ? `البداية ${screen} · الرد ${answer} · ${fps} فريم/ث (${p.slowFrames} فريم بطيء من ${frames.length})`
    : `Start ${screen} · answer ${answer} · ${fps} fps (${p.slowFrames} slow of ${frames.length})`;
}
