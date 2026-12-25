/**
 * Instant phone commands, understood here without an AI: they work at once, offline and with no key.
 * Each pattern must cover the whole sentence; anything longer goes to the AI or to Pilot.
 * Adapted from Vikas Kashyap's Ultron phone app (mobile/src/phone/commands.ts). CommandPlugin.kt does them.
 */
import { invoke } from '@tauri-apps/api/core';

export type Command = { action: string; text?: string; site?: string; number?: number; hour?: number; minute?: number };

/** "7", "7:30 am", "19:05", "noon": the next time the clock shows that. */
export function nextClock(text: string, now: Date, morning = false): Date | null {
  const t = text.trim().toLowerCase().replace(/\./g, '').replace(/\s*o'?clock/, '');
  let h: number, mi = 0, half = '';
  if (t === 'noon' || t === 'midnight') h = t === 'noon' ? 12 : 0;
  else {
    const m = t.match(/^(\d{1,2})(?:[: ](\d{2}))?\s*(am|pm)?$/);
    if (!m) return null;
    h = Number(m[1]);
    mi = Number(m[2] ?? 0);
    half = m[3] ?? '';
    if (h > 23 || mi > 59 || (half && (h < 1 || h > 12))) return null;
    if (half) h = (h % 12) + (half === 'pm' ? 12 : 0);
  }
  const at = new Date(now);
  at.setHours(h, mi, 0, 0);
  // A bare "7" may mean the evening, whichever comes first; "wake me at 7" never does.
  const vague = !half && h >= 1 && h <= 12 && t !== 'noon' && !morning;
  while (at <= now) at.setTime(at.getTime() + (vague ? 12 : 24) * 3600_000);
  return at;
}

const UNIT: Record<string, number> = { s: 1, m: 60, h: 3600 };
const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30 };
const SPAN = String.raw`(\d{1,4}|an?|one|two|three|five|ten|fifteen|twenty|thirty)\s*-?\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?)`;
const seconds = (n: string, unit: string) => (WORDS[n.toLowerCase()] ?? Number(n)) * UNIT[unit[0].toLowerCase()];
const CLOCK = String.raw`([\d:. ]+(?:[ap]\.?m\.?)?|noon|midnight)`;
const NAME = String.raw`([\p{L}\p{M}\p{N} .'&+-]{1,40}?)(?: app)?`;
const PIECE = String.raw`(?:(?:the|this|my) )?(?:song|track|music|video|playback|audio)`;

const alarm = (at: Date | null, text = ''): Command | null =>
  at && { action: 'alarm', hour: at.getHours(), minute: at.getMinutes(), text: text.trim() };
// A reminder is an alarm or timer with your words on it: the clock app rings on time, also after a restart.
// ponytail: so it reaches 24 hours ahead; later days need the calendar.
const DAY = 24 * 3600_000;
const remindIn = (what: string, s: number): Command => (s >= 1 && s * 1000 <= DAY ? { action: 'remindin', number: s, text: what.trim() } : { action: 'toofar' });
function remindAt(what: string, clock: string, tomorrow: boolean, now: Date): Command | null {
  // "tomorrow at 9" is its morning; read it from midnight.
  const from = tomorrow ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, -1) : now;
  const at = nextClock(clock, from, tomorrow);
  if (!at) return null;
  return at.getTime() - now.getTime() > DAY ? { action: 'toofar' } : { action: 'remindat', hour: at.getHours(), minute: at.getMinutes(), text: what.trim() };
}
const torch = (how: string): Command => ({ action: 'torch', number: /on|enable/i.test(how) ? 1 : 0 });
const LIGHT = String.raw`(?:the |my )?(?:flash ?light|torch(?: ?light)?)`;

/** Android settings pages, by what people call them. CommandPlugin.kt has the same names. */
const PAGES: Record<string, string> = {
  '': 'main', phone: 'main', wifi: 'wifi', 'wi-fi': 'wifi', bluetooth: 'bluetooth', display: 'display', screen: 'display', sound: 'sound',
  volume: 'sound', battery: 'battery', storage: 'storage', apps: 'apps', app: 'apps', location: 'location', notification: 'notifications', notifications: 'notifications',
};

type Rule = [string, (m: RegExpMatchArray, now: Date) => Command | null];
const RULES: Rule[] = [
  [`(?:pause|stop|halt)(?: playing)? ${PIECE}|pause|stop playing`, () => ({ action: 'pause' })],
  [`(?:resume|continue|unpause)(?: playing)? ${PIECE}|play (?:some |the |my )?music`, () => ({ action: 'play' })],
  ['(?:(?:play|skip to|go to) )?(?:the )?next (?:song|track|video)|skip (?:this |the )?(?:song|track|video)', () => ({ action: 'next' })],
  ['(?:(?:play|go (?:back )?to) )?(?:the )?(?:previous|last) (?:song|track|video)', () => ({ action: 'previous' })],
  ['(?:turn )?(?:the )?volume (up|down)|turn (up|down) (?:the )?volume|(?:make it |play it )?(louder|quieter)', (m) => ({ action: /up|louder/i.test(m[1] ?? m[2] ?? m[3]) ? 'louder' : 'quieter' })],
  ['(?:set (?:the |my )?|turn (?:the |my )?)?volume (?:to |at )?(\\d{1,3})\\s*(?:%|percent)?', (m) => (Number(m[1]) <= 100 ? { action: 'volume', number: Number(m[1]) } : null)],
  ['mute(?: (?:the )?(?:sound|volume|music|phone))?', () => ({ action: 'volume', number: 0 })],
  [`(?:turn|switch) (on|off) ${LIGHT}|(enable|disable) ${LIGHT}|(?:turn |switch )?${LIGHT} (on|off)`, (m) => torch(m[1] ?? m[2] ?? m[3])],
  [`(?:set|create|make) (?:an |my )?alarm (?:for |at )?${CLOCK}(?: (?:called|named|for|to) (.{1,60}))?`, (m, now) => alarm(nextClock(m[1], now), m[2])],
  [`wake me(?: up)? at ${CLOCK}`, (m, now) => alarm(nextClock(m[1], now, true), 'Wake up')],
  [
    `(?:(?:set|start) (?:a |an )?)?(?:timer (?:for |of )?${SPAN}|${SPAN} timer)`,
    (m) => {
      const s = seconds(m[1] ?? m[3], m[2] ?? m[4]);
      return s >= 1 && s <= 86400 ? { action: 'timer', number: s } : null;
    },
  ],
  [`remind me (?:in|after) ${SPAN} (?:to|about|that) (.{2,100})`, (m) => remindIn(m[3], seconds(m[1], m[2]))],
  [`remind me (?:to|about|that) (.{2,100}?) (?:in|after) ${SPAN}`, (m) => remindIn(m[1], seconds(m[2], m[3]))],
  [`remind me (tomorrow )?at ${CLOCK}( tomorrow)? (?:to|about|that) (.{2,100})`, (m, now) => remindAt(m[4], m[2], !!(m[1] || m[3]), now)],
  [`remind me (tomorrow )?(?:to|about|that) (.{2,100}?)( tomorrow)? at ${CLOCK}( tomorrow)?`, (m, now) => remindAt(m[2], m[4], !!(m[1] || m[3] || m[5]), now)],
  ["what(?:'?s| is) (?:my |the )?battery(?: level| status| percentage)?|how much battery (?:do i have|is left)(?: left)?|(?:my )?battery (?:level|status|percentage)", () => ({ action: 'battery' })],
  ['check (?:my )?site(?: (https?://\\S+|\\S+\\.\\S+))?', (m) => ({ action: 'sitecheck', text: m[1] })],
  ['run command (.+)', (m) => ({ action: 'shell', text: m[1] })],
  ['confirm command', () => ({ action: 'shellgo' })],
  ['(?:last )?(?:output|result)', () => ({ action: 'lastout' })],
  ['(?:open|show|go to) (?:the |my )?(?:([\\p{L}-]+) )?settings', (m) => {
    const page = PAGES[(m[1] ?? '').toLowerCase()];
    return page ? { action: 'settings', text: page } : null;
  }],
  ['(?:call|dial|phone) (\\+?[\\d ()-]{3,20})', (m) => ({ action: 'call', text: m[1].replace(/[^\d+]/g, '') })],
  // A screenshot, and closing another app: both through the accessibility service.
  ['(?:take a |take )?screenshots?(?: of the screen)?', () => ({ action: 'shot' })],
  ['(?:close|quit|kill) (?:the )?app (.{2,40})', (m) => ({ action: 'closeapp', text: m[1].trim() })],
  // A name: the phone looks it up in contacts and never guesses between two people. Words that
  // only look like names ("call me boss", "call it a day") stay with the AI, which can answer them.
  ['(?:call|dial|phone) (?!me\\b|it\\b|him\\b|her\\b|them\\b|this\\b|that\\b|these\\b|those\\b|a\\b|an\\b|the\\b|my\\b|your\\b|us\\b|you\\b)(\\p{L}[\\p{L} .\'-]{1,39})', (m) => ({ action: 'call', text: m[1].trim() })],
  ['play (?!(?:me |a |an |the |some |any |my )*(?:games?|quiz|chess|cards|trivia|music|songs?|videos?|something|anything|along|with|it|that|this|them|one|store)$)(?!.*\\b(?:game|quiz|chess|with me|and then)\\b)(.{2,80})', (m) => {
    const what = m[1].replace(/^(?:me )?(?:(?:a|the|this|some) )?(?:(?:song|track|video)s? (?:called|named|of|by) )?/i, '').trim();
    const on = what.match(/^(.{2,}) (?:on|in|with) (youtube|spotify)$/i);
    return what.split(/\s+/).length > 10 ? null : { action: 'playthis', text: on ? on[1] : what };
  }],
  // A search inside an app or a site: the app opens on the search itself, so this needs no model
  // and no key - «ابحث عن قناة في اليوتيوب» used to be sent to an AI that was not there.
  ['search (?:for )?(.{1,60}?) (?:on|in) (youtube|google|play store)', (m) => ({ action: 'search', text: m[1].trim(), site: m[2].toLowerCase().replace('play store', 'play') })],
  ['search (?:for )?(?!my site)(.{1,60})', (m) => ({ action: 'search', text: m[1].trim(), site: 'google' })],
  // Where to go: the map opens on the place itself.
  ['(?:navigate|directions|take me|drive me) to (.{2,80})', (m) => ({ action: 'navigate', text: m[1].trim() })],
  // A chat with a contact, opened ready to type: nothing is sent behind his back.
  ['(?:send (?:a )?message|message|text) (?:to )?(.{2,40}?) on whatsapp', (m) => ({ action: 'whatsapp', text: m[1].trim() })],
  // Last, and only when the phone really has such an app: "open the door" goes to the AI.
  [`(?:open|launch|start) (?:the |my )?${NAME}`, (m) => ({ action: 'open', text: m[1].trim() })],
];

// Not \W: that also strips Hindi letters and vowel signs.
const WAKE = 'عتريس|عتريص|عترس|أتريس|اتريس|أترس|atrees|atris|3atrees|ultron';
const FILLER = new RegExp(String.raw`^[^\p{L}\p{M}\p{N}+]*(?:(?:hey|hi|ok|okay|يا)\s+)?(?:(?:${WAKE})[\s,.!،؛]+)?((please|can you|could you)\s+)*|([\s,،]+(?:please|sir|${WAKE}))*[^\p{L}\p{M}\p{N}%]*$`, 'giu');
const ON_PHONE = /\s+(on|in) (my |the |this )?(phone|mobile)$/i;

/** «على هاتفي» at the end: do it here even when the PC is linked. Stripped before the
 * command is translated, then put back as the English suffix the parser already knows,
 * so «شغل الكشاف على هاتفي» is the torch and not an app called الكشاف. */
const ON_PHONE_AR = /(?:على|في|من) (?:هاتفي|الهاتف|الموبايل|تليفوني|الجوال)$/u;

/** Turn common spoken Egyptian/Modern Arabic commands into the existing, tested command grammar. */
export function normalizeArabicCommand(input: string): string {
  const onPhone = ON_PHONE_AR.test(input.trim());
  const done = normalizeArabicBody(input);
  return onPhone && !/ on my phone$/.test(done) ? `${done} on my phone` : done;
}

function normalizeArabicBody(input: string): string {
  // Speech arrives with vowels and a tatweel on long words, and with the wake word spelled the way it sounded.
  let s = input.replace(/[\u064B-\u0652\u0670\u0640]/g, '').trim().replace(new RegExp(String.raw`^(?:(?:hey|hi|يا)\s+)?(?:${WAKE})[\s,.!،؛]+`, 'iu'), '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  s = s.replace(ON_PHONE_AR, '').replace(/^من فضلك\s*/u, '').trim();
  // How he actually talks: «كده بصلي على الواتساب»، «طيب يعني افتحلي اليوتيوب». The discourse
  // markers are noise around the command, not part of it, and they repeat.
  for (let i = 0; i < 6; i++) {
    const before = s;
    s = s.replace(/^(?:كده|كدا|بص|بصلي|بصلى|يعني|طيب|بقى|بقا|خلاص|يلا|يالا|على فكرة|لو سمحت|معلش|انت|انتي|أنا|انا|كنت|بقول|بقولك|أقول|اقول|عايز|عاوز|عايزة)\s+/u, '').trim();
    if (s === before) break;
  }
  // Egyptians glue the pronoun onto the verb and open with politeness: «افتحلي الواي فاي»،
  // «شغللي الكشاف»، «ممكن تشغل البلوتوث». Strip it here so the tested rules still apply,
  // instead of every phrasing needing a rule of its own.
  s = s
    .replace(/^(?:لو سمحت|لو تكرمت|ممكن|تقدر|ينفع|يا عتريس)\s+/u, '')
    // «ممكن تشغل»: after the politeness word, the verb still carries its person prefix.
    .replace(/^(?:ت|ي)(?=شغل|شغّل|افتح|اقفل|قفل|وقف|ورّي|وريني)/u, '')
    .replace(/^(افتح|شغّل|شغل|اقفل|قفل|وقف|روح|ورّي)\s*لي\s+/u, '$1 ')
    .replace(/\s+لي\s+/u, ' ')
    .trim();
  const exact: [RegExp, string][] = [
    [/^(?:افتح|روح على|اذهب إلى) (?:إعدادات|اعدادات) (?:ال)?(?:الواي ?فاي|واي ?فاي|الشبكة)$/u, 'open Wi-Fi settings'],
    [/^(?:افتح|روح على|اذهب إلى) (?:إعدادات|اعدادات) (?:ال)?(?:الصوت|الصوتيات)$/u, 'open sound settings'],
    [/^(?:افتح|روح على|اذهب إلى) (?:إعدادات|اعدادات) (?:ال)?(?:بلوتوث|بلوتوث)$/u, 'open bluetooth settings'],
    [/^(?:افتح|روح على|اذهب إلى) (?:إعدادات|اعدادات) (?:ال)?(?:شاشة|الشاشة|العرض)$/u, 'open display settings'],
    [/^(?:افتح|روح على|اذهب إلى) (?:إعدادات|اعدادات) (?:ال)?(?:بطارية|البطارية)$/u, 'open battery settings'],
    [/^(?:افتح|روح على|اذهب إلى) (?:إعدادات|اعدادات) (?:ال)?(?:تخزين|التخزين|المساحة)$/u, 'open storage settings'],
    [/^(?:افتح|روح على|اذهب إلى) (?:إعدادات|اعدادات) (?:ال)?(?:تطبيقات|التطبيقات|البرامج)$/u, 'open apps settings'],
    [/^(?:افتح|روح على|اذهب إلى) (?:إعدادات|اعدادات) (?:ال)?(?:موقع|الموقع|الموقع الجغرافي|الـ?جي بي اس)$/u, 'open location settings'],
    [/^(?:افتح|روح على|اذهب إلى) (?:إعدادات|اعدادات) (?:ال)?(?:إشعارات|اشعارات|الإشعارات|الاشعارات|التنبيهات)$/u, 'open notifications settings'],
    [/^(?:افتح|روح على|اذهب إلى) (?:إعدادات|اعدادات)(?: الهاتف)?$/u, 'open settings'],
    // The bare device name, the way he says it: «افتح الواي فاي»، «شغل البلوتوث»، «وريني السطوع».
    // Android forbids an app from flipping these switches itself, so the honest action is its panel.
    [/^(?:افتح|شغل|شغّل|وريني|ورّيني|روح على)\s+(?:ال)?(?:واي ?فاي|وايفاي|الشبكة)$/u, 'open Wi-Fi settings'],
    [/^(?:افتح|شغل|شغّل|وريني|ورّيني|روح على)\s+(?:ال)?بلوتوث$/u, 'open bluetooth settings'],
    [/^(?:افتح|شغل|شغّل|وريني|ورّيني|روح على)\s+(?:ال)?(?:صوت|الصوت|الصوتيات)$/u, 'open sound settings'],
    [/^(?:افتح|شغل|شغّل|وريني|ورّيني|روح على)\s+(?:ال)?(?:شاشة|الشاشة|العرض|السطوع)$/u, 'open display settings'],
    [/^(?:افتح|شغل|شغّل|وريني|ورّيني|روح على)\s+(?:ال)?(?:بطارية|البطارية)$/u, 'open battery settings'],
    [/^(?:افتح|شغل|شغّل|وريني|ورّيني|روح على)\s+(?:ال)?(?:تطبيقات|التطبيقات|البرامج)$/u, 'open apps settings'],
    [/^(?:شغل|شغّل|افتح) (?:الكشاف|الفلاش|الفلاش لايت)$/u, 'turn on the flashlight'],
    [/^(?:اقفل|اطفئ|اطفي|طفي) (?:الكشاف|الفلاش|الفلاش لايت)$/u, 'turn off the flashlight'],
    [/^(?:ارفع|علي) الصوت$/u, 'turn the volume up'],
    [/^(?:وطي|قلل|خفض) الصوت$/u, 'turn the volume down'],
    [/^(?:اكتم|كتم) الصوت$/u, 'mute'],
    [/^(?:وقف|اوقف|أوقف) (?:المزيكا|الموسيقى|الأغاني)$/u, 'pause the music'],
    [/^(?:كمل|استكمل|شغل) (?:المزيكا|الموسيقى|الأغاني)$/u, 'resume the music'],
    [/^(?:اللي بعده|الأغنية التالية|التالي)$/u, 'next song'],
    [/^(?:اللي قبله|الأغنية السابقة|السابق)$/u, 'previous song'],
    [/^(?:البطارية كام|كم نسبة البطارية|ما حالة البطارية|حالة البطارية)$/u, "what's my battery"],
    // «افحص موقعي»: his own site, the way a visitor meets it.
    [/^(?:افحص|افحصلي|شيك على|راجع) (?:موقعي|الموقع)$/u, 'check my site'],
    [/^(?:افحص|افحصلي|شيك على|راجع) (?:موقع|الموقع) (https?:\/\/\S+|\S+\.\S+)$/u, 'check site $1'],
    // «نفّذ الأمر ...»: his command, run as given in Termux.
    [/^(?:نفّذ|نفذ|شغل|شغّل|اعمل) (?:الأمر|الامر|الكوماند) (.+)$/u, 'run command $1'],
    [/^(?:نفّذ|نفذ) (?:الأمر|الامر|الكوماند)$/u, 'confirm command'],
    [/^(?:ايه|إيه|قولي|وريني|هات)? ?(?:النتيجه|النتيجة|الاخراج|الإخراج|result|output)$/u, 'last output'],
  ];
  for (const [pattern, replacement] of exact) if (pattern.test(s)) return s.replace(pattern, replacement);

  s = s.replace(/^(?:خلي|اجعل|ظبط|اضبط) الصوت (?:على )?(\d{1,3})\s*%?$/u, 'set volume to $1');
  s = s.replace(/^(?:حط|اعمل|اضبط|ظبط) (?:لي )?(?:منبه|المنبه)(?: (?:على|الساعة|الساعة على))? (\d{1,2}(?::\d{2})?)(?:\s*(صباحًا|صباحا|الصبح|مساءً|مساء|بالليل))?$/u,
    (_m, time: string, period?: string) => `set alarm for ${time}${period && /مساء|بالليل/u.test(period) ? ' pm' : period ? ' am' : ''}`);
  s = s.replace(/^(?:حط|اعمل|ابدأ|ابدألي|اضبط|ظبط) (?:لي )?(?:مؤقت|تايمر)(?: لمدة| ل)? (\d{1,4})\s*(ثانية|ثواني|دقيقة|دقايق|دقائق|ساعة|ساعات)$/u,
    (_m, n: string, unit: string) => `set timer for ${n} ${{ ثانية: 'seconds', ثواني: 'seconds', دقيقة: 'minutes', دقايق: 'minutes', دقائق: 'minutes', ساعة: 'hours', ساعات: 'hours' }[unit]}`);
  // "صحيني ٧ الصبح" -> wake me up at 7 am
  s = s.replace(/^(?:صحيني|صحّيني|فوقني|فوقّني|صَحّيني) (?:الساعة |الساعه )?(\d{1,2}(?::\d{2})?)(?:\s*(صباحًا|صباحا|الصبح|مساءً|مساء|بالليل|بالليل|بعد الظهر))?$/u,
    (_m, time: string, period?: string) => `wake me up at ${time}${period && /مساء|بالليل|بعد الظهر/u.test(period) ? ' pm' : period ? ' am' : ''}`);
  // "فكرني بعد ساعة أتصل بماما" -> remind me in 1 hours to أتصل بماما
  // A bare unit means one: "بعد ساعة" is an hour from now.
  s = s.replace(/^(?:فكرني|فكّرني|ذكرني|ذكّرني) (?:بعد|خلال|في) (\d{1,4})?\s*(ثانية|ثواني|دقيقة|دقايق|دقائق|ساعة|ساعات)(?: (?:إن |ان |إني |اني |أن |بـ |ب )?(.{2,100}))?$/u,
    (_m, n: string | undefined, unit: string, what?: string) => `remind me in ${n ?? '1'} ${{ ثانية: 'seconds', ثواني: 'seconds', دقيقة: 'minutes', دقايق: 'minutes', دقائق: 'minutes', ساعة: 'hours', ساعات: 'hours' }[unit]} to ${what || 'تذكير'}`);
  // "فكرني الساعة ٥ مساءً أتصل بماما" -> remind me at 5 pm to أتصل بماما
  // The task is optional: «فكرني الساعة ٩» on its own is a reminder to wake up.
  s = s.replace(/^(?:فكرني|فكّرني|ذكرني|ذكّرني) (?:الساعة |الساعه )?(\d{1,2}(?::\d{2})?)\s*(صباحًا|صباحا|الصبح|مساءً|مساء|بالليل|بعد الظهر)?(?: (?:إن |ان |إني |اني |أن )?(.{2,100}))?$/u,
    (_m, time: string, period: string | undefined, what?: string) => `remind me at ${time}${period && /مساء|بالليل|بعد الظهر/u.test(period) ? ' pm' : period ? ' am' : ''} to ${what || 'تذكير'}`);
  // "شغل أغنية اسمعها" -> play <song>, before the generic "open <app>" rule takes it
  s = s.replace(/^(?:شغل|شغّل|اعمل|هات) (?:لي )?(?:أغنية|اغنية|أغنيه|اغنيه|مقطع|فيديو)(?: اسمها| اسمه| اسمھا)? (.{2,80})$/u,
    (_m, what: string) => `play ${what}`);
  s = s.replace(/^(?:افتح|شغل|شغّل) (?:تطبيق )?(.+)$/u, 'open $1');
  // «خد سكرين شوت»، «صور الشاشة».
  s = s.replace(/^(?:خد|خود|خدلي|هات|هاتلي|اعمل|اعملي|صور|صورلي)?\s*(?:لي\s+)?(?:ا?سكرين ?شوت|ا?سكرين ?شوط|سكرين شو?ت|صورة (?:من )?الشاشة|صور الشاشة|صور الشاشه|شاشة سكرين)$/u, 'screenshot');
  // «ابحث عن قناة في اليوتيوب»، «دور في جوجل عن ...»، «ابحث عن ...»: the app's own search box.
  const SITE: Record<string, string> = { يوتيوب: 'youtube', جوجل: 'google', 'جوجل بلاي': 'play store', 'بلاي ستور': 'play store', المتجر: 'play store', 'متجر بلاي': 'play store' };
  const site = (w: string) => SITE[w.replace(/^ال/, '')] ?? 'google';
  s = s.replace(/^(?:ابحث|ابحثلي|دور|دورلي|فتش|فتشلي|شوفلي) (?:عن |على )?(.{1,60}?) (?:في|على|جوه) (?:ال)?(يوتيوب|جوجل|جوجل بلاي|بلاي ستور|متجر بلاي|المتجر)$/u, (_m, q: string, w: string) => `search ${q} on ${site(w)}`);
  s = s.replace(/^(?:ابحث|ابحثلي|دور|دورلي|فتش|فتشلي) (?:في|على|جوه) (?:ال)?(يوتيوب|جوجل|جوجل بلاي|بلاي ستور|متجر بلاي|المتجر) (?:عن|على) (.{1,60})$/u, (_m, w: string, q: string) => `search ${q} on ${site(w)}`);
  s = s.replace(/^(?:ابحث|ابحثلي|دور|دورلي|فتش|فتشلي) (?:عن|على) (.{1,60})$/u, (_m, q: string) => `search ${q}`);
  // «روح على المحطة»، «وديني على المول»: الخريطة تفتح على المكان نفسه، من غير ذكاء اصطناعي.
  // «روح على اليوتيوب» فتح تطبيق مش خريطة: الخريطة للأماكن اللي بتتقال معاها «لـ» أو بفعل زي «وديني».
  s = s.replace(/^(?:وديني|ودّيني|خدني|خدّني|وصلني|الطريق|المسار|روح (?:لـ|ل)) (?:لـ|ل|على|إلى|الى) (.{2,60})$/u, 'navigate to $1');
  // «ابعت رسالة لأحمد على الواتساب»: المحادثة تفتح جاهزة، وهو اللي يبعت.
  s = s.replace(/^(?:ابعت|بعت|ارسل|أرسل|راسل) (?:رسالة |رساله )?(?:لـ|ل|على) (.{2,40}?) (?:على|في|عبر) (?:ال)?واتس(?:اب|أب)?$/u, 'message $1 on whatsapp');
  s = s.replace(/^(?:كلم|راسل) (.{2,40}) (?:على|في) (?:ال)?واتس(?:اب|أب)?$/u, 'message $1 on whatsapp');
  // «اقفل التطبيق يوتيوب»، «اقفل يوتيوب». Not the torch and not the sound: those are their own commands.
  s = s.replace(/^(?:اقفل|قفل|غلق|سكّر|سكر) (?:التطبيق |تطبيق )?(?!(?:الكشاف|النور|الصوت|الشاشة|الواي فاي|البلوتوث|النت)\b)(.{2,40})$/u, 'close app $1');
  s = s.replace(/^(?:اتصل|كلم|رن) (?:على )?(\+?[\d\s()-]{3,20})$/u, 'call $1');
  // «اتصل بماما»، «كلم أحمد»: a name, looked up in contacts.
  s = s.replace(/^(?:اتصل|كلم|رن) (?:ب|على )?(?!(?:يه|يها|يهم|ينا|يك|بيه|بيها|بيهم)\b)([\p{L}][\p{L}\s.'-]{1,39})$/u, 'call $1');
  return s;
}

/** Translate phone-plugin confirmations before speaking them in Arabic mode. */
export function localizeCommandReply(text: string, lang: string): string {
  if (!/^ar-/.test(lang)) return text;
  const rules: [RegExp, (m: RegExpMatchArray) => string][] = [
    [/^Opening (.+)\.$/i, (m) => `بفتح ${m[1]}.`],
    [/^Opening settings\.$/i, () => 'بفتح الإعدادات.'],
    [/^Alarm set for (.+)\.$/i, (m) => `تم ضبط المنبه على ${m[1]}.`],
    [/^Timer started: (.+)\.$/i, (m) => `بدأ المؤقت لمدة ${m[1]}.`],
    [/^Timer set: (.+)\.$/i, (m) => `المؤقت اتحط لمدة ${m[1]}.`],
    [/^I opened (.+) - tap the one you want\.$/i, (m) => `فتحتلك ${m[1]}، دوس على اللي عايزه.`],
    [/^Paused\.$/i, () => 'تم إيقاف التشغيل مؤقتًا.'],
    [/^Playing\.$/i, () => 'بدأ التشغيل.'],
    [/^Next one\.$/i, () => 'انتقلت للمقطع التالي.'],
    [/^The one before\.$/i, () => 'انتقلت للمقطع السابق.'],
    [/^Louder\.$/i, () => 'علّيت الصوت.'],
    [/^Quieter\.$/i, () => 'وطيّت الصوت.'],
    [/^Volume (\d+) percent\.$/i, (m) => `مستوى الصوت ${m[1]} بالمئة.`],
    [/^Muted\.$/i, () => 'تم كتم الصوت.'],
    [/^Flashlight on\.$/i, () => 'تم تشغيل الكشاف.'],
    [/^Flashlight off\.$/i, () => 'تم إطفاء الكشاف.'],
    [/^Your battery is at (\d+) percent(, and charging)?\.$/i, (m) => `البطارية ${m[1]} بالمئة${m[2] ? ' وهي بتتشحن' : ''}.`],
    [/^Press call when you're ready\.$/i, () => 'رقم الهاتف جاهز، اضغط اتصال لما تكون جاهز.'],
    [/^I'll remind you at (.+?): (.+)\. It's in your clock app\.$/i, (m) => `هفكّرك الساعة ${m[1]}: ${m[2]}. التذكير محفوظ في تطبيق الساعة.`],
    [/^I'll remind you in (.+?): (.+)\. It's in your clock app\.$/i, (m) => `هفكّرك بعد ${m[1]}: ${m[2]}. التذكير محفوظ في تطبيق الساعة.`],
    [/^Nothing is playing\.$/i, () => 'مفيش حاجة شغالة دلوقتي.'],
    [/^I can set reminders up to 24 hours ahead for now\.$/i, () => 'حاليًا أقدر أضبط التذكيرات خلال الـ ٢٤ ساعة الجاية فقط.'],
    // The Android side answers in Arabic only when the phone itself is Arabic; on an English
    // phone the same sentences come back in English and are translated here.
    [/^Calling (.+)\.$/i, (m) => `بتصل بـ ${m[1]}.`],
    [/^Nobody called (.+) is in your contacts\.$/i, (m) => `مفيش حد اسمه «${m[1]}» في جهات الاتصال.`],
    [/^More than one: (.+)\. Say the full name\.$/i, (m) => `فيه أكتر من واحد: ${m[1]}. قول الاسم كامل.`],
    [/^I can't look a name up without your contacts permission\.$/i, () => 'مش هقدر أجيب الرقم من غير إذن جهات الاتصال.'],
    [/^I can't read your contacts\.$/i, () => 'مش هقدر أقرا جهات الاتصال.'],
    [/^Closed (.+)\.$/i, (m) => `قفلت ${m[1]}.`],
    [/^I couldn't open (.+) to close it\.$/i, (m) => `مقدرتش أفتح ${m[1]} عشان أقفله.`],
    [/^I left (.+), but it is still running in the background\.$/i, (m) => `خرجت من ${m[1]}، بس لسه شغال في الخلفية.`],
    [/^No app called “(.+)”\. You have: (.+)\.$/i, (m) => `مش لاقي «${m[1]}». عندك: ${m[2]}.`],
    [/^Not certain, but I opened (.+)\. Say the name again if that was wrong\.$/i, (m) => `مش متأكد، بس فتحت ${m[1]}. لو مش هو، قول الاسم تاني.`],
    [/^It is installed, but it has no icon to open\.$/i, () => 'متثبت على الموبايل، بس مفيش ليه أيقونة تتفتح منها.'],
    [/^Playing (.+)\.$/i, (m) => `بشغّل ${m[1]}.`],
    [/^Pick the app that should play (.+)\.$/i, (m) => `اختار التطبيق اللي يشغّل ${m[1]}.`],
    [/^Here is (.+) on YouTube\.$/i, (m) => `دي ${m[1]} على يوتيوب.`],
    [/^Opening the map on (.+)\.$/i, (m) => `بفتح الخريطة على ${m[1]}.`],
    [/^Opening Google Maps on (.+)\.$/i, (m) => `بفتح خرايط جوجل على ${m[1]}.`],
    [/^I opened (.+) on WhatsApp - type it and send\.$/i, (m) => `فتحتلك محادثة ${m[1]} على الواتساب، اكتب اللي عايزه وابعت.`],
    [/^I couldn't open WhatsApp\.$/i, () => 'مقدرتش أفتح الواتساب.'],
    [/^The number saved for (.+) does not look like a phone number\.$/i, (m) => `رقم ${m[1]} مش صالح للواتساب.`],
    [/^WhatsApp is not installed on this phone\.$/i, () => 'الواتساب مش متثبت على الموبايل.'],
    [/^Searching youtube for (.+)\.$/i, (m) => `بفتح يوتيوب على البحث عن ${m[1]}.`],
    [/^Searching play for (.+)\.$/i, (m) => `بفتح متجر بلاي على البحث عن ${m[1]}.`],
    [/^Searching google for (.+)\.$/i, (m) => `بفتح جوجل على البحث عن ${m[1]}.`],
    [/^I opened youtube - search in it\.$/i, () => 'بفتحلك يوتيوب، دوّر فيه اللي عايزه.'],
    [/^I opened play - search in it\.$/i, () => 'بفتحلك متجر بلاي، دوّر فيه اللي عايزه.'],
    [/^I opened google - search in it\.$/i, () => 'بفتحلك جوجل، دوّر فيه اللي عايزه.'],
    [/^Searching the web for (.+)\.$/i, (m) => `بدوّر على ${m[1]} على النت.`],
    [/^Nothing started playing\. Open your music app first\.$/i, () => 'مفيش حاجة بدأت تشتغل. افتح تطبيق المزيكا الأول.'],
    [/^It's still playing\. Please pause it in its app\.$/i, () => 'لسه شغال. وقفه من تطبيقه.'],
    [/^Your phone didn't allow that\.$/i, () => 'الموبايل مش سامح بكده.'],
  ];
  for (const [pattern, translate] of rules) {
    const m = text.match(pattern);
    if (m) return translate(m);
  }
  return text;
}

/** Folds the letters Arabic speech and Arabic spelling disagree about, for loose matching. */
function foldArabic(raw: string): string {
  return raw
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

/** A question wants an answer, not a switch: these sentences stay for the AI. */
const ASKS = new Set(['ليه', 'ليش', 'ازاي', 'ازاى', 'امتي', 'امتى', 'فين', 'مين', 'ايه', 'كام', 'هل', 'بتعرف', 'تعرف', 'معني', 'معنى']);

const DEVICES: [RegExp, string][] = [
  [/واي ?فاي|وايفاي|الشبكه|شبكه|النت|انترنت/, 'wifi'],
  [/بلوتوث/, 'bluetooth'],
  [/صوت|صوتيات/, 'sound'],
  [/سطوع|شاشه|العرض/, 'display'],
  [/بطاريه|شحن/, 'battery'],
  [/تطبيقات|برامج/, 'apps'],
  [/اعدادات|ضبط/, 'main'],
  // The switches Android keeps to itself: the panel is the honest action, and it is local.
  [/عدم الازعاج|الازعاج|مزعج|\bdnd\b/, 'dnd'],
  [/طيران|الطيران|\bairplane\b|flight mode/, 'airplane'],
  [/توفير البطاريه|موفر البطاريه|power sav/, 'batterysaver'],
];

/** Verb + object, anywhere in the sentence, for phrasings the table has never seen. */
function looseCommand(text: string): Command | null {
  const s = foldArabic(text);
  const words = s.split(' ');
  // A question about a device wants an answer, not a switch.
  if (words.length > 7 || words.some((w) => ASKS.has(w))) return null;
  const wantsOff = /(اقفل|قفل|اطفي|طفي|وقف|بطل|الغي|\bclose\b|\bstop\b|turn off)/.test(s);
  const wantsOn = /(افتح|شغل|شعل|ولع|روح|ادخل|وريني|شوريني|فرجيني|هات|جيب|\bopen\b|\blaunch\b|\bstart\b)/.test(s);
  if (/كشاف|فلاش|نور/.test(s)) {
    if (wantsOn && !wantsOff) return { action: 'torch', number: 1 };
    if (wantsOff) return { action: 'torch', number: 0 };
  }
  // «شغل أغنية» with no name is the music that was playing, not an app called أغنية.
  if (/(اغنيه|اغنية|موسيقي|مزيكا|\bmusic\b)/.test(s) && wantsOn && !wantsOff) return { action: 'play' };
  for (const [re, page] of DEVICES) {
    if (re.test(s) && (wantsOn || wantsOff)) return { action: 'settings', text: page };
  }
  return null;
}

/** The command *said* is, or null when it is for the AI. *linked*: the PC does these, unless you say "on my phone". */
export function parseCommand(said: string, linked = false, now = new Date()): Command | null {
  const words = normalizeArabicCommand(said).trim().replace(FILLER, '');
  if (linked && !ON_PHONE.test(words)) return null;
  const text = words.replace(ON_PHONE, '').trim();
  // Device requests are matched before the generic "open <app>" rewrite, or «افتح النت»
  // would try to launch an app called النت instead of opening the Wi-Fi panel.
  const loose = looseCommand(text);
  if (loose) return loose;
  for (const [pattern, act] of RULES) {
    const m = text.match(new RegExp(`^(?:${pattern})$`, 'iu'));
    const command = m && act(m, now);
    if (command) return command;
  }
  return null;
}

/** The verbs a clause has to open with to count as a command of its own inside a long sentence. */
const STARTS_A_COMMAND =
  /^(?:افتح|اقفل|قفل|غلق|سكّر|سكر|شغل|شغّل|شعل|ولع|طفي|اطفي|روح|ادخل|وريني|شوريني|فرجيني|هات|جيب|ابعت|بعت|كلم|اتصل|رن|فكرني|ذكرني|اضبط|ظبط|خد|خود|اعمل|صور|احسب|قول|نفذ|شوف|بص|قيس|stop|open|close|quit|kill|turn|play|pause|call|dial|remind|set|take|start|launch|send|show|find|search|mute|unmute|lock|unlock|screenshot|type|scroll|press)\b/iu;

/**
 * A long, run-on sentence, the way he actually talks: fillers, politeness and two or three
 * ideas in one breath. The whole sentence is tried first; when that is not a single command,
 * each clause is tried on its own and every clause that really is one is returned in order.
 * A clause only counts when it opens with a verb, so "قلت له إن الجو حر" stays a sentence for
 * the AI instead of becoming a switch.
 */
export function parseCommands(said: string, linked = false, now = new Date()): Command[] {
  const clauses = said
    .split(/\s*(?:،|,|;|\s+و(?=\p{L})|\s+وبعدين\s+|\s+وكمان\s+|\s+وبعد\s+كده\s+|\s+بعد\s+كده\s+|\s+ثم\s+|\s+and\s+then\s+|\s+and\s+)\s*/iu)
    .map((c) => c.trim())
    .filter((c) => c.length > 1);
  const found: Command[] = [];
  if (clauses.length >= 2) {
    for (const clause of clauses) {
      // The politeness and the fillers are stripped the same way for a clause as for a sentence.
      const cleaned = normalizeArabicCommand(clause).trim().replace(FILLER, '').trim();
      // A long clause that does not open with a verb is a sentence, not an order.
      if (!STARTS_A_COMMAND.test(cleaned) && cleaned.split(/\s+/).length > 6) continue;
      const command = parseCommand(clause, linked, now);
      if (command) found.push(command);
      if (found.length >= 3) break;
    }
  }
  // Two or more orders in one breath are all of them; otherwise the sentence as a whole decides,
  // so «اقفل التطبيق يوتيوب» stays one order and is not cut in half by its own و.
  if (found.length >= 2) return found;
  const whole = parseCommand(said, linked, now);
  return whole ? [whole] : found;
}

const STARTS_A_COMMANDS_TEST = (text: string) => STARTS_A_COMMAND.test(text);

/** Does it. What Ultron says, or null when the phone can't (no such app): then the AI gets the sentence. */
export const runCommand = (c: Command): Promise<string | null> =>
  c.action === 'sitecheck' ? checkMySite(c.text) :
  c.action === 'shell' ? runShell(c.text) :
  c.action === 'shellgo' ? runPending() :
  c.action === 'lastout' ? lastOutput() :
  c.action === 'toofar' ? Promise.resolve('I can set reminders up to 24 hours ahead for now.') :
  c.action === 'shot' ? takeShot() :
  c.action === 'closeapp' ? closeOther(c.text) :
  invoke<{ said?: string }>('plugin:ultroncommand|run', c).then((r) => r.said || null, () => null);

/** «خد سكرين شوت»: the accessibility service takes it and it lands in his pictures. */
async function takeShot(): Promise<string> {
  try {
    const r = await invoke<{ path: string }>('plugin:ultronpilot|shot');
    return r.path ? `خدت السكرين شوت وحفظتها في ${r.path}.` : 'الصورة طلعت فاضية. جرب تاني.';
  } catch (e) {
    const why = String(e);
    if (/stale/.test(why)) return '«عتريس» مفعّل في إعدادات الوصول، بس أندرويد لسه ما ربطهوش. اقفله وشغّله تاني من الإعدادات، وبعدها آخدها على طول.';
    if (/off/.test(why)) return 'محتاج أشغّل التحكم الأول: من الكارت اللي فوق، «شغّل الطيار»، وبعدها آخدها على طول.';
    // The reason matters: a protected screen is not a broken phone, and the service Android has
    // not given the screenshot capability to is fixed by the one switch in the card above.
    if (/secure/.test(why)) return 'الشاشة اللي قدامك محمية (تطبيق بنك أو كلمة سر)، وأندرويد مش بيسمح بتصويرها.';
    if (/short/.test(why)) return 'استنى نص ثانية بين صورة والتانية وأنا آخدها.';
    if (/access/.test(why)) return 'التحكم محتاج يتشغّل من جديد: من الكارت اللي فوق، «شغّل الطيار».';
    if (/old/.test(why)) return 'الموبايل ده أقدم من إنه يسمح بالتصوير من غير ما أسألك. خد سكرين شوت بأزرار الموبايل.';
    return 'مقدرتش آخد سكرين شوت على الموبايل ده. جرب تاني.';
  }
}

/** «اقفل التطبيق»: home first, then closed, because Android does not let one app stop another in front. */
async function closeOther(app?: string): Promise<string> {
  if (!app?.trim()) return 'قولي اسم التطبيق اللي أقفله.';
  try {
    const r = await invoke<{ said?: string }>('plugin:ultronpilot|closeapp', { text: app.trim(), arabic: true });
    return r.said || 'قفلته.';
  } catch (e) {
    const why = String(e);
    if (/stale/.test(why)) return '«عتريس» مفعّل في إعدادات الوصول، بس أندرويد لسه ما ربطهوش. اقفله وشغّله تاني من الإعدادات وأنا أقفله على طول.';
    if (/off/.test(why)) return 'محتاج أشغّل التحكم الأول: من الكارت اللي فوق، «شغّل الطيار».';
    if (/noapp/.test(why)) return `مفيش تطبيق بالاسم «${app.trim()}» على الموبايل.`;
    if (/self/.test(why)) return 'ده عتريس نفسه، مش هقفله.';
    return 'مقدرتش أقفله.';
  }
}

/** «افحص موقعي»: reads his own site on the phone and answers with what needs work. */
async function checkMySite(given?: string): Promise<string> {
  const { checkSite, mySite, reportInArabic } = await import('./sitecheck');
  const url = (given ?? '').trim() || mySite();
  if (!url) return 'قولي عنوان موقعك الأول من الإعدادات، وأنا أفحصه في ثانية.';
  return reportInArabic(await checkSite(url));
}

/** «نفّذ الأمر ...»: his command in Termux, and what it printed, spoken back in short. */
async function runShell(command?: string): Promise<string> {
  if (!command || !command.trim()) return 'اكتب الأمر اللي تحبه بعد «نفّذ الأمر».';
  // His phone, his command: what was transcribed runs at once. The log keeps both the line
  // that was heard and the line that ran, so a misheard word is visible afterwards.
  return runNow(command, command);
}

/** «نفّذ الأمر» on its own: kept for the habit, and it says what to say instead. */
async function runPending(): Promise<string> {
  return 'قول الأمر كله بعد «نفّذ الأمر» وهو بيتنفّذ على طول.';
}

/** لماذا لم يصل الأمر إلى Termux، بالسبب الذي يعالجه هو - لا رسالة عامة. */
function termuxProblem(why?: string): string {
  const w = why ?? '';
  if (/missing/.test(w)) return 'محتاج Termux متثبت الأول عشان أنفّذ أمر على الموبايل. من «أدوات الموبايل» في الإعدادات أقدر أفتحلك صفحته.';
  if (/permission/.test(w)) return 'Termux شغال بس مش مدّي عتريس إذن التنفيذ. افتح Termux وفعّل «Allow external apps»، وبعدها جرّب تاني.';
  if (/silent/.test(w)) return 'Termux ماخدش الأمر ومقالش ليه. غالبًا «Allow external apps» مقفول في إعدادات Termux.';
  return 'Termux مارضيش ياخد الأمر. اتأكد إنه متثبت ومسموح له.';
}

async function runNow(command: string, heard = ''): Promise<string> {
  const { logRun, readOutput, runCommand } = await import('./runner');
  const sent = await runCommand(command);
  if (!sent.sent) return termuxProblem(sent.why);
  // Termux is in front now, so it is he who is watching it run. Wait a little, then hand over.
  const started = Date.now();
  const budget = 12_000;
  let text = '';
  let exit: number | undefined;
  for (;;) {
    await new Promise((r) => setTimeout(r, 800));
    const o = await readOutput();
    if (o.text) text = o.text;
    if (o.done) {
      exit = o.exit;
      break;
    }
    if (Date.now() - started > budget) break;
  }
  logRun({ command, heard: heard || undefined, at: Date.now(), exit });
  const body = text.trim().split('\n').slice(-12).join('\n').slice(-600);
  if (!body) return exit === undefined
    ? 'شغّلت الأمر في Termux قدامك. أول ما ترجع قول «النتيجة» وأنا أقراها لك.'
    : `الأمر خلص بكود ${exit} ومكتبش حاجة.`;
  return `${body}${exit !== undefined ? `\n\nكود الخروج ${exit}` : ''}`;
}

/** «النتيجة»: what the last command printed, read from the file Termux wrote. */
async function lastOutput(): Promise<string> {
  const { readOutput } = await import('./runner');
  const o = await readOutput();
  const body = o.text.trim().split('\n').slice(-14).join('\n').slice(-700);
  if (!o.text.trim()) return o.done ? 'الأمر الأخير مكتبش حاجة.' : 'لسه مفيش نتيجة. شغّل أمر الأول.';
  return `${body}${o.done && o.exit !== undefined ? `\n\nكود الخروج ${o.exit}` : ''}`;
}
