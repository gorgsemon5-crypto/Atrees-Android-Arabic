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
let turnStart: number | null = null;
let tapAt: number | null = null;
let tapMs: number | null = null;
let moveMs: number | null = null;
let firstCharMs: number | null = null;
let turnMs: number | null = null;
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
  turnStart = spokenAt;
  firstCharMs = null;
}

/** The first character of the answer is on screen. */
export function markFirstChar(): void {
  if (turnStart === null || firstCharMs !== null) return;
  firstCharMs = performance.now() - turnStart;
}

/** A finger went down on a control. */
export function markTap(): void {
  tapAt = performance.now();
}

/** The screen he asked for is painted: two frames, one for React to commit and one to draw. */
export function markScreen(): void {
  if (tapAt === null) return;
  const at = tapAt;
  tapAt = null;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      tapMs = performance.now() - at;
      // The worst frame while the new screen settles: what a stutter actually is.
      const from = performance.now();
      let last = from;
      let worst = 0;
      const step = (t: number) => {
        worst = Math.max(worst, t - last);
        last = t;
        if (t - from < 450) requestAnimationFrame(step);
        else moveMs = Math.round(worst);
      };
      requestAnimationFrame(step);
    }),
  );
}

/** The whole turn is over: the last sound has played. */
export function markTurnEnd(): void {
  if (turnStart === null) return;
  turnMs = performance.now() - turnStart;
  turnStart = null;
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

export type Perf = { startMs: number; screenMs: number | null; answerMs: number | null; firstCharMs: number | null; turnMs: number | null; tapMs: number | null; moveMs: number | null; frameMs: number; slowFrames: number };

export function perf(): Perf {
  return {
    startMs: Math.round(started),
    screenMs: firstScreen === null ? null : Math.round(firstScreen),
    answerMs: answerMs === null ? null : Math.round(answerMs),
    firstCharMs: firstCharMs === null ? null : Math.round(firstCharMs),
    turnMs: turnMs === null ? null : Math.round(turnMs),
    tapMs: tapMs === null ? null : Math.round(tapMs),
    moveMs,
    frameMs: Math.round(pct(frames, 0.5) * 10) / 10,
    slowFrames: frames.filter((d) => d > 33).length,
  };
}

/** ٠١٢٣٤٥٦٧٨٩, and the Arabic decimal separator, so a number reads like the rest of the app. */
export const arabicDigits = (text: string): string =>
  text.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]).replace('.', '٫');

/** Each number on its own line, with its unit written out: what About shows, and what he reads out. */
export function perfRows(arabic = true): [string, string][] {
  const p = perf();
  const n = (v: string) => (arabic ? arabicDigits(v) : v);
  const seconds = (ms: number) => (ms >= 1000 ? n(`${(ms / 1000).toFixed(1)}`) + (arabic ? ' ثانية' : ' s') : n(`${Math.round(ms)}`) + (arabic ? ' مللي ثانية' : ' ms'));
  const fps = p.frameMs ? Math.round(1000 / p.frameMs) : 0;
  return [
    [arabic ? 'الفتح' : 'Opening', p.screenMs === null ? (arabic ? 'لسه' : 'not yet') : seconds(p.screenMs)],
    [arabic ? 'أول حرف بعد ما تسكت' : 'First letter after you stop', p.firstCharMs === null ? (arabic ? 'لسه' : 'not yet') : seconds(p.firstCharMs)],
    [arabic ? 'أول صوت' : 'First sound', p.answerMs === null ? (arabic ? 'لسه' : 'not yet') : seconds(p.answerMs)],
    [arabic ? 'الرد كله' : 'The whole reply', p.turnMs === null ? (arabic ? 'لسه' : 'not yet') : seconds(p.turnMs)],
    [arabic ? 'الشاشة بتفتح بعد الضغط' : 'Screen opens after a tap', p.tapMs === null ? (arabic ? 'لسه' : 'not yet') : seconds(p.tapMs)],
    [arabic ? 'أطول فريم في الحركة' : 'Longest frame while moving', p.moveMs === null ? (arabic ? 'لسه' : 'not yet') : seconds(p.moveMs)],
    [arabic ? 'الفريمات' : 'Frames', fps ? n(`${fps}`) + (arabic ? ' في الثانية' : ' per second') : (arabic ? 'لسه' : 'not yet')],
    [arabic ? 'فريمات بطيئة' : 'Slow frames', n(`${p.slowFrames}`) + (arabic ? ` من ${n(`${frames.length}`)} فريم` : ` of ${frames.length}`)],
  ];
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
