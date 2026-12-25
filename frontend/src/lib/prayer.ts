/**
 * Prayer times and the hijri date, computed on the phone.
 *
 * No service, no key, no network: the sun's position and the Egyptian General Authority of
 * Survey's angles (Fajr 19.5°, Isha 17.5°) are enough to know when to pray in Tanta.
 * The hijri date comes from the phone's own calendar data (Umm al-Qura), which is offline too.
 */

/** Egyptian cities he might name, and the two he is most likely in. */
const CITIES: Record<string, [number, number]> = {
  طنطا: [30.7885, 31.0019],
  القاهرة: [30.0444, 31.2357],
  الجيزة: [30.0131, 31.2089],
  الإسكندرية: [31.2001, 29.9187],
  اسكندرية: [31.2001, 29.9187],
  المنصورة: [31.0409, 31.3785],
  الزقازيق: [30.5877, 31.502],
  دمياط: [31.4165, 31.8133],
  بورسعيد: [31.2653, 32.3019],
  الإسماعيلية: [30.5965, 32.2715],
  السويس: [29.9668, 32.5498],
  أسيوط: [27.1809, 31.1837],
  المنيا: [28.1099, 30.7503],
  سوهاج: [26.5591, 31.6957],
  أسوان: [24.0889, 32.8998],
  الأقصر: [25.6872, 32.6396],
  قنا: [26.1551, 32.716],
  بني_سويف: [29.0661, 31.0994],
  الفيوم: [29.3084, 30.8428],
  شبين_الكوم: [30.5556, 31.009],
  كفر_الشيخ: [31.1107, 30.9388],
  دمنهور: [31.0341, 30.4682],
  مرسى_مطروح: [31.3543, 27.2373],
  الغردقة: [27.2579, 33.8116],
  شرم_الشيخ: [27.9158, 34.33],
};

export const HOME_CITY = 'طنطا';

export type Times = {
  fajr: number; sunrise: number; dhuhr: number; asr: number; maghrib: number; isha: number;
};

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** The sun's declination and the equation of time, in minutes, for a day of the year. */
function sun(dayOfYear: number): { dec: number; eqt: number } {
  const g = (2 * Math.PI * (dayOfYear - 1)) / 365;
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g)
    - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
    - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g)
    - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  return { dec, eqt };
}

/** The hour angle (degrees) at which the sun sits at `altitude`, or null when it never does. */
function hourAngle(lat: number, dec: number, altitude: number): number | null {
  const cosH = (Math.sin(rad(altitude)) - Math.sin(rad(lat)) * Math.sin(dec)) /
    (Math.cos(rad(lat)) * Math.cos(dec));
  if (cosH > 1 || cosH < -1) return null; // the sun does not reach that height today
  return deg(Math.acos(cosH));
}

/**
 * Times for one day at one place, as hours after local midnight.
 * `tzOffsetHours` is the offset in force that day (Egypt is +2, and +3 in summer time).
 */
export function timesFor(date: Date, lat: number, lon: number, tzOffsetHours: number, fajrAngle = 19.5, ishaAngle = 17.5): Times {
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  const { dec, eqt } = sun(dayOfYear);
  const noon = 12 + tzOffsetHours - lon / 15 - eqt / 60;
  const h = (angle: number, before: boolean): number => {
    const ha = hourAngle(lat, dec, angle);
    if (ha == null) return noon; // a latitude where it does not happen: no invented time
    return noon + (before ? -ha : ha) / 15;
  };
  // Asr: when an object's shadow is as long as itself plus its noon shadow (Shafi'i).
  // Shafi'i: the shadow is as long as the object plus its shadow at noon.
  const asrAlt = deg(Math.atan(1 / (1 + Math.tan(Math.abs(rad(lat) - dec)))));
  return {
    fajr: h(-fajrAngle, true),
    sunrise: h(-0.833, true),
    dhuhr: noon,
    asr: h(asrAlt, false),
    maghrib: h(-0.833, false),
    isha: h(-ishaAngle, false),
  };
}

/** Is this a question about prayer, and about which city? null when it is not one. */
export function prayerPlace(said: string): string | null {
  const t = said.trim();
  if (!/صلا[هة]|صلاه|الصلاه|الصلاة|الفجر|الظهر|العصر|المغرب|العشا|العشاء|المغرب|مواعيد/.test(t)) return null;
  // «في طنطا» / «في القاهرة»: the city he names, else where he is.
  const named = Object.keys(CITIES).find((c) => t.includes(c));
  return named ?? HOME_CITY;
}

export function cityCoords(city: string): [number, number] {
  return CITIES[city] ?? CITIES[HOME_CITY];
}

const NAMES: [keyof Times, string][] = [
  ['fajr', 'الفجر'], ['sunrise', 'الشروق'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء'],
];

const clock = (hours: number): string => {
  const total = Math.round(hours * 60);
  const h24 = Math.floor(total / 60) % 24;
  const m = total % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  // The prayer's own name carries the time of day: a suffix on top of it only adds noise.
  return `${h12}:${String(m).padStart(2, '0')}`;
};

/** «بعد ساعة وعشر دقايق»: how long until a time, the way a person says it. */
export function untilText(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 2) return 'دلوقتي';
  if (m < 60) return `بعد ${m} دقيقة`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  const hours = h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${h} ساعات`;
  if (rest === 0) return `بعد ${hours}`;
  const mins = rest === 1 ? 'دقيقة' : rest === 2 ? 'دقيقتين' : `${rest} دقايق`;
  return `بعد ${hours} و${mins}`;
}

/** The hijri date from the phone's own calendar data: offline, and it matches Egypt's. */
export function hijri(date: Date): string | null {
  try {
    return new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  } catch {
    return null;
  }
}

/** «صلاة المغرب كام؟» / «مواعيد الصلاة» answered in one Egyptian sentence. */
export function prayerAnswer(said: string, now = new Date(), tzOffsetHours = -now.getTimezoneOffset() / 60): string | null {
  const city = prayerPlace(said);
  if (!city) return null;
  const [lat, lon] = cityCoords(city);
  const t = timesFor(now, lat, lon, tzOffsetHours);
  const nowHours = now.getHours() + now.getMinutes() / 60;
  const asked = NAMES.find(([key]) => new RegExp(NAMES.find(([k]) => k === key)![1]).test(said));
  const next = NAMES.map(([key, name]) => ({ key, name, at: t[key] })).find((x) => x.at > nowHours);
  const when = next ? `${next.name} ${clock(next.at)} (${untilText((next.at - nowHours) * 60)})` : `فجر بكرة ${clock(t.fajr)}`;
  const where = city === HOME_CITY ? '' : ` في ${city}`;
  const hijriDate = hijri(now);
  if (asked) {
    const [key, name] = asked;
    const at = t[key];
    const passed = at <= nowHours;
    return `${name}${where} ${clock(at)}${passed ? '' : ` (${untilText((at - nowHours) * 60)})`}.${hijriDate ? ` النهاردة ${hijriDate} هجريًا.` : ''}`;
  }
  return `الصلاة الجاية${where} ${when}.${hijriDate ? ` النهاردة ${hijriDate} هجريًا.` : ''}`;
}

/** One short line for the phone's own screen: the next prayer, and today's hijri date. */
export function prayerLine(now = new Date(), city = HOME_CITY, tzOffsetHours = -now.getTimezoneOffset() / 60): string {
  const [lat, lon] = cityCoords(city);
  const t = timesFor(now, lat, lon, tzOffsetHours);
  const nowHours = now.getHours() + now.getMinutes() / 60;
  const next = NAMES.map(([key, name]) => ({ name, at: t[key] })).find((x) => x.at > nowHours);
  const hijriDate = hijri(now);
  // «العشاء 6:24 · ١٦ رجب ١٤٤٨»: the «هـ» is implied, the year is not.
  const short = hijriDate ? hijriDate.replace(/\s*هـ$/, '').trim() : '';
  const prayer = next ? `${next.name} ${clock(next.at)}` : `الفجر ${clock(t.fajr)}`;
  return short ? `${prayer} · ${short}` : prayer;
}
