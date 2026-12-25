/**
 * What changed in each version of the phone app, newest first. It ships inside the app, so
 * "What's new" works without internet. A test fails when the app's version has no notes here.
 */
export type Notes = {
  version: string;
  items: [title: string, text: string][];
  /** The same notes in Egyptian Arabic, shown when the phone is set to Arabic. */
  itemsAr?: [title: string, text: string][];
};

export const NOTES: Notes[] = [
  {
    version: '1.0.7',
    items: [
      ['It opens', 'The app closed the moment it opened on a phone: the plugins were still being registered under the old package name. Fixed.'],
      ['It says why it closed', 'If it ever closes by itself, the next open shows the reason and copies the report, so it can be sent on.'],
      ['The PC speaks Arabic too', 'Every window of the PC app reads in Egyptian Arabic, and the assistant answers in it from the first launch. English is one setting away.'],
      ['Changing the look by voice', '“Humanoid mode” and “orb mode” now work in Arabic as well.'],
      ['Fixed', 'The savings-sharing dialog and the data it sent to an outside server are gone, and the project links point at this repository.'],
    ],
    itemsAr: [
      ['التطبيق بقى يفتح', 'كان بيقفل أول ما يتفتح على الموبايل لأن البلوجنات كانت لسه بتتسجّل باسم الحزمة القديمة. اتصلح.'],
      ['بيقولك قفل ليه', 'لو قفل لوحده في أي وقت، أول ما تفتحه تاني بيقولك السبب وينسخ التقرير عشان تبعته.'],
      ['الحاسوب بقى بيتكلم عربي كمان', 'كل شاشات تطبيق الحاسوب بالمصري، والمساعد بيرد بالمصري من أول تشغيل. والإنجليزي اختيار واحد بعيد.'],
      ['تغيير الشكل بالصوت', '«وضع الإنسان الآلي» و«وضع الكورة» بقوا شغالين بالعربي كمان.'],
      ['اتصلح', 'شاشة مشاركة التوفير والبيانات اللي كانت بتروح لسيرفر بره اتشالت، وروابط المشروع بقت على ريبو عتريس.'],
    ],
  },
  {
    version: '1.0.6',
    items: [
      ['Updates from inside the app', 'Ultron tells you when a new version is out and installs it when you say so. Look yourself in Settings, About and help.'],
      ['New Settings', 'Every topic has its own page. Your AI keys are under AI and keys.'],
      ['The voice you choose', 'Male or female now also applies when Ultron speaks with your phone’s own voices.'],
      ['Your language', 'Ultron answers in the language you speak, English or Hindi.'],
      ['Your own look', 'The neural orb is the default. Choose another in Settings, Look and theme, or say “humanoid mode” and “orb mode”.'],
      ['A quicker Pilot', 'It opens the app you name at once and no longer waits for a busy AI at every step. It also swipes through video feeds and does every part of a longer request.'],
      ['Fixed', 'The humanoid no longer stays black on phones short of memory, and the chat never claims it took a picture or sent a message.'],
    ],
    itemsAr: [
      ['عتريس بقى يرد بصوته بالعربي', 'قبل كده كان بيكتب عربي ومش بينطق. دلوقتي بيقرا الرد بالعربي بصوته.'],
      ['الإعدادات كلها بالمصري', 'الذكاء الاصطناعي والمفاتيح، Gemma، ربط الحاسوب، الصوت واللغة، طريقة الكلام، الشكل، والمساعدة — كلها عربي.'],
      ['أوامر مصرية أكتر', 'إعدادات البلوتوث والشاشة والبطارية والتخزين والتطبيقات والموقع والإشعارات، و«صحيني ٧ الصبح»، و«فكرني بعد ساعة…»، و«شغل أغنية اسمها…».'],
      ['اسم جديد وحزمة جديدة', 'التطبيق اسمه عتريس، وحزمته com.atrees.phone، فمش هيتعارض مع أي نسخة تانية على نفس الهاتف.'],
      ['الواجهة من اليمين للشمال', 'الشاشات بتتقلب صح في العربي، وسهم الرجوع بيشاور صح.'],
      ['تحديثات من عندنا', 'التطبيق بيدوّر على النسخ الجديدة في ريبو عتريس نفسه، ويقولك الجديد بالعربي.'],
      ['مفيش دفع ولا مفاتيح داعمين', 'كل حاجة مجانية. لو حبيت تساعد، نجمة على GitHub وبس.'],
    ],
  },
  {
    version: '1.0.4',
    items: [
      ['Pilot works inside apps', 'It taps, scrolls and writes, and asks before it posts, sends, buys or deletes.'],
      ['Answers without your PC', 'Weather, news and web search.'],
      ['Memory', 'Say “Remember that I park on level 3”. Later ask “Where did I park?”'],
      ['Timers, alarms and reminders', 'They also work when your clock app only takes alarms.'],
    ],
  },
  {
    version: '1.0.3',
    items: [['Instant commands', 'Alarms, timers, music, volume, flashlight, calls and opening apps, without an AI key.']],
  },
  {
    version: '1.0.2',
    items: [
      ['Pilot', 'Tap the crosshair and say what to do. Ultron taps and types for you.'],
      ['Safer keys', 'Your AI keys are encrypted on the phone.'],
    ],
  },
  {
    version: '1.0.1',
    items: [['Ultron on your phone', 'Talk, type or show it something with the camera. On its own, or linked to your PC.']],
  },
];

const SEEN = 'ultron.notes.seen';

/** The notes to show once after an update. A first install has nothing to compare, so it gets none. */
export function unseenNotes(version: string): Notes | null {
  const mine = version.split('-')[0];
  if (!mine || localStorage.getItem(SEEN) === mine) return null;
  const usedBefore = localStorage.getItem(SEEN) || localStorage.getItem('ultron.setup') || localStorage.getItem('ultron.settings');
  const notes = NOTES.find((n) => n.version === mine);
  if (usedBefore && notes) return notes;
  notesSeen(mine);
  return null;
}
export const notesSeen = (version: string) => localStorage.setItem(SEEN, version.split('-')[0]);
