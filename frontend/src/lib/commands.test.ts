import { expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: async (_: string, c: { text?: string }) => (c.text === 'door' ? {} : { said: 'Opening Clock.' }) }));

import { nextClock, parseCommand, parseCommands, runCommand } from './commands';

const NOW = new Date(2026, 2, 1, 15, 0); // 1 March 2026, 3 pm
const said = (s: string, linked = false) => parseCommand(s, linked, NOW);

it.each(['ليه الكشاف مش شغال', 'ازاي افتح البلوتوث', 'ايه احسن تطبيق للصور'])('a question is not a switch: %s', (s) => {
  // A question about a device wants an answer, not its settings panel.
  expect(said(s)).toBeNull();
});

it.each([
  ['Open WhatsApp.', { action: 'open', text: 'WhatsApp' }],
  ['إيه النتيجة', { action: 'lastout' }],
  ['نفّذ الأمر nmap -sV example.com', { action: 'shell', text: 'nmap -sV example.com' }],
  // He talks the way people talk: the discourse markers are noise around the command.
  ['يا عتريس طيب يعني افتحلي اليوتيوب', { action: 'open', text: 'اليوتيوب' }],
  ['كده بصلي كده افتح الكاميرا', { action: 'open', text: 'الكاميرا' }],
  ['بقى على فكرة شغللي الكشاف', { action: 'torch', number: 1 }],
  ['hey Ultron, can you open the camera app please', { action: 'open', text: 'camera' }],
  ['Atrees, open WhatsApp', { action: 'open', text: 'WhatsApp' }],
  ['يا عتريس شغل الكشاف', { action: 'torch', number: 1 }],
  // The way he actually says it: the pronoun glued to the verb, politeness in front, the
  // device named on its own. These used to fall through to the model, which then asked him
  // to repeat instead of doing it.
  ['افتحلي الواي فاي', { action: 'settings', text: 'wifi' }],
  ['شغللي الكشاف', { action: 'torch', number: 1 }],
  ['ممكن تشغل البلوتوث', { action: 'settings', text: 'bluetooth' }],
  ['وريني السطوع', { action: 'settings', text: 'display' }],
  ['يا عتريس افتحلي الصوت', { action: 'settings', text: 'sound' }],
  ['لو سمحت افتح البطارية', { action: 'settings', text: 'battery' }],
  // Phrasings no rule has ever seen: verb and device anywhere in the sentence.
  ['افتح النت', { action: 'settings', text: 'wifi' }],
  ['شغل النور', { action: 'torch', number: 1 }],
  ['شوريني التطبيقات', { action: 'settings', text: 'apps' }],
  ['وريني السطوع شوية', { action: 'settings', text: 'display' }],
  ['شغل اغنية', { action: 'play' }],
  // A reminder with no task attached is still a reminder: «فكرني الساعة ٩».
  ['فكرني الساعة 9', { action: 'remindat', hour: 21, minute: 0, text: 'تذكير' }],
  ['عتريس افتح إعدادات الواي فاي', { action: 'settings', text: 'wifi' }],
  ['open माय जियो', { action: 'open', text: 'माय जियो' }],
  ['open settings', { action: 'settings', text: 'main' }],
  ['open Wi-Fi settings', { action: 'settings', text: 'wifi' }],
  ['Set an alarm for 7:30 am', { action: 'alarm', hour: 7, minute: 30, text: '' }],
  ['set alarm at 6 p.m. called gym', { action: 'alarm', hour: 18, minute: 0, text: 'gym' }],
  ['wake me up at 7', { action: 'alarm', hour: 7, minute: 0, text: 'Wake up' }],
  ['set a timer for 10 minutes', { action: 'timer', number: 600 }],
  ['start a 2 hour timer', { action: 'timer', number: 7200 }],
  ['remind me in 20 minutes to check the oven', { action: 'remindin', number: 1200, text: 'check the oven' }],
  ['remind me to stretch in an hour', { action: 'remindin', number: 3600, text: 'stretch' }],
  ['remind me to call mom at 5 pm', { action: 'remindat', hour: 17, minute: 0, text: 'call mom' }],
  ['remind me at 9 pm to lock the door', { action: 'remindat', hour: 21, minute: 0, text: 'lock the door' }],
  ['remind me tomorrow at 9 to pay the rent', { action: 'remindat', hour: 9, minute: 0, text: 'pay the rent' }],
  ['remind me to pay the rent tomorrow at 6 pm', { action: 'toofar' }],
  ['pause the music', { action: 'pause' }],
  ['play the next song', { action: 'next' }],
  ['volume 40%', { action: 'volume', number: 40 }],
  ['turn the volume up', { action: 'louder' }],
  ['turn on the flashlight', { action: 'torch', number: 1 }],
  ['torch off', { action: 'torch', number: 0 }],
  ["what's my battery", { action: 'battery' }],
  ['call +91 98765 43210', { action: 'call', text: '+919876543210' }],
  // A name is a call now: the phone looks it up in contacts and never guesses between two people.
  ['call Mom', { action: 'call', text: 'Mom' }],
  // A screenshot and closing another app, both through the control service.
  ['خد سكرين شوت', { action: 'shot' }],
  ['اقفل التطبيق يوتيوب', { action: 'closeapp', text: 'يوتيوب' }],
  ['اقفل الكشاف', { action: 'torch', number: 0 }],
  ['اتصل بماما', { action: 'call', text: 'ماما' }],
  ['play Lonely by Akon', { action: 'playthis', text: 'Lonely by Akon' }],
  ['play a song called Kesariya on YouTube', { action: 'playthis', text: 'Kesariya' }],
  ['شغل الكشاف', { action: 'torch', number: 1 }],
  ['اقفل الكشاف', { action: 'torch', number: 0 }],
  ['افتح إعدادات الواي فاي', { action: 'settings', text: 'wifi' }],
  ['البطارية كام', { action: 'battery' }],
  ['اضبط منبه الساعة 7 صباحا', { action: 'alarm', hour: 7, minute: 0, text: '' }],
  ['اضبط مؤقت 5 دقائق', { action: 'timer', number: 300 }],
])('%s', (text, want) => expect(said(text)).toEqual(want));

// The way he actually talks: fillers, politeness, and two or three orders in one breath.
it.each([
  ['يعني أنا كنت بقول لو سمحت افتح النت وشغل الكشاف', [{ action: 'settings', text: 'wifi' }, { action: 'torch', number: 1 }]],
  ['طيب بص يا عتريس، خد سكرين شوت', [{ action: 'shot' }]],
  ['اقفل التطبيق يوتيوب وكمان فكرني الساعة 9', [{ action: 'closeapp', text: 'يوتيوب' }, { action: 'remindat', hour: 21, minute: 0, text: 'تذكير' }]],
])('%s lands on every order in it', (text, want) => expect(parseCommands(text, false, NOW)).toEqual(want));

// A sentence that only sounds like orders stays a sentence for the AI.
it.each(['قلت له إن الجو حر', 'مش عارف أعمل إيه النهارده خالص', 'هو أنا ليه بنسى كل حاجة'])('leaves "%s" to the AI', (text) =>
  expect(parseCommands(text, false, NOW)).toEqual([]),
);

it.each([
  'open whatsapp and message Ravi, then call him back in the evening', 'turn on the lights', 'call me boss', 'call it a day', 'set an alarm', 'remind me about the meeting', 'remind me to be kind',
  'set an alarm for 25', 'what is the time', 'how does a battery work', 'play a game with me', 'play chess', 'play', 'volume 400', 'set a timer for 0 seconds', '',
])('leaves "%s" to the AI', (text) => expect(said(text)).toBeNull());

it('linked to the PC, the PC does them unless you say "on my phone"', () => {
  expect(said('open youtube', true)).toBeNull();
  expect(said('open youtube on my phone', true)).toEqual({ action: 'open', text: 'youtube' });
  expect(said('turn on the torch on my phone', true)).toEqual({ action: 'torch', number: 1 });
});

it('reads clock times as the next moment they can mean', () => {
  const at = (t: string, morning = false) => nextClock(t, NOW, morning)?.toString() ?? null;
  expect(at('7')).toBe(new Date(2026, 2, 1, 19, 0).toString());
  expect(at('7', true)).toBe(new Date(2026, 2, 2, 7, 0).toString());
  expect(at('noon')).toBe(new Date(2026, 2, 2, 12, 0).toString());
  for (const bad of ['24', '7:61', '13 pm', '0 am', 'soon']) expect(at(bad)).toBeNull();
});

it('hands back what the phone cannot do', async () => {
  expect(await runCommand({ action: 'open', text: 'clock' })).toBe('Opening Clock.');
  expect(await runCommand({ action: 'open', text: 'door' })).toBeNull();
  expect(await runCommand({ action: 'toofar' })).toMatch(/24 hours/);
});

// Egyptian Arabic, the way it is actually spoken. Each line is a sentence, and what the phone does with it.
it.each([
  ['افتح إعدادات البلوتوث', { action: 'settings', text: 'bluetooth' }],
  ['روح على إعدادات الإشعارات', { action: 'settings', text: 'notifications' }],
  ['افتح اعدادات البطارية', { action: 'settings', text: 'battery' }],
  ['شغل الكشاف', { action: 'torch', number: 1 }],
  ['اقفل الكشاف', { action: 'torch', number: 0 }],
  ['ارفع الصوت', { action: 'louder' }],
  ['وطي الصوت', { action: 'quieter' }],
  ['خلي الصوت على ٥٠', { action: 'volume', number: 50 }],
  ['اكتم الصوت', { action: 'volume', number: 0 }],
  ['اللي بعده', { action: 'next' }],
  ['وقف المزيكا', { action: 'pause' }],
  ['حط منبه ٧ الصبح', { action: 'alarm', hour: 7, minute: 0, text: '' }],
  ['صحيني ٧ الصبح', { action: 'alarm', hour: 7, minute: 0, text: 'Wake up' }],
  ['صحيني الساعة ٦:٣٠ مساءً', { action: 'alarm', hour: 18, minute: 30, text: 'Wake up' }],
  ['حط مؤقت ١٠ دقايق', { action: 'timer', number: 600 }],
  ['فكرني بعد ساعة أتصل بماما', { action: 'remindin', number: 3600, text: 'أتصل بماما' }],
  ['ذكرني بعد ٢٠ دقيقة أشرب مياه', { action: 'remindin', number: 1200, text: 'أشرب مياه' }],
  ['فكرني الساعة ٥ مساءً أتصل بماما', { action: 'remindat', hour: 17, minute: 0, text: 'أتصل بماما' }],
  ['البطارية كام', { action: 'battery' }],
  ['شغل أغنية اسمها ماما', { action: 'playthis', text: 'ماما' }],
  ['افتح واتساب', { action: 'open', text: 'واتساب' }],
  // The wake word as speech recognition actually writes it, with a comma after it.
  ['عتريص، شغل الكشاف', { action: 'torch', number: 1 }],
  ['اتريس افتح واتساب', { action: 'open', text: 'واتساب' }],
  ['يا أتريس وقف المزيكا', { action: 'pause' }],
  // Vowels and a tatweel on a long word: what a dictation engine hands over.
  ['حطّ منبّه ٧ الصبح', { action: 'alarm', hour: 7, minute: 0, text: '' }],
  ['صَحّيني الساعة ٦:٣٠ مساءً', { action: 'alarm', hour: 18, minute: 30, text: 'Wake up' }],
  ['شغّل الكشّاف', { action: 'torch', number: 1 }],
  // «على هاتفي» means do it here, and must not turn the torch into an app name.
  ['شغل الكشاف على هاتفي', { action: 'torch', number: 1 }],
  ['حط منبه ٧ الصبح على هاتفي', { action: 'alarm', hour: 7, minute: 0, text: '' }],
  ['وقف المزيكا على الموبايل', { action: 'pause' }],
])('%s', (sentence, want) => {
  expect(said(sentence)).toEqual(want);
});
