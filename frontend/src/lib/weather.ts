/**
 * «الجو عامل إيه في طنطا؟» answered from a real source instead of the model's memory.
 * Open-Meteo is free and needs no key: geocoding finds the place from its Arabic name,
 * then one forecast call gives what a person asks about.
 */

/** The place he means when he does not name one. */
export const HOME = 'طنطا';

const WMO: Record<number, string> = {
  0: 'صافي', 1: 'صافي تقريبًا', 2: 'سحب متفرقة', 3: 'غايم', 45: 'شبورة', 48: 'شبورة متجمدة',
  51: 'رشّة خفيفة', 53: 'رشّة', 55: 'رشّة تقيلة', 56: 'رشّة متجمدة', 57: 'رشّة متجمدة تقيلة',
  61: 'مطر خفيف', 63: 'مطر', 65: 'مطر غزير', 66: 'مطر متجمد', 67: 'مطر متجمد غزير',
  71: 'تلج خفيف', 73: 'تلج', 75: 'تلج غزير', 77: 'حبيبات تلج',
  80: 'زخّات خفيفة', 81: 'زخّات', 82: 'زخّات عنيفة', 85: 'زخّات تلج', 86: 'زخّات تلج غزيرة',
  95: 'رعد وبرق', 96: 'رعد وبرق مع حبيبات تلج', 99: 'رعد وبرق شديد',
};

export const sky = (code: number): string => WMO[code] ?? 'جو متقلب';

/** Is this a question about the weather, and about where? null when it is not one. */
export function weatherPlace(said: string): string | null {
  const t = said.trim();
  if (!/الجو|الطقس|درجة الحرارة|حالة الجو|الدنيا مطر|هتمطر/.test(t)) return null;
  // «في طنطا», «في القاهرة», «في الإسكندرية»: the place he names, else home.
  const place = /(?:في|ف|ب)\s+([\u0621-\u064A][\u0621-\u064A\s]{1,20}?)(?:\s*(?:النهاردة|دلوقتي|بكرة|الصبح|بالليل|\?|؟|$))/.exec(t)?.[1]?.trim();
  return place || HOME;
}

const round = (n: number) => Math.round(n);

/** What he hears: today's numbers and sky, in one spoken sentence. */
export function weatherSentence(place: string, now: { temp: number; feels: number; code: number }, today: { max: number; min: number }): string {
  return `الجو في ${place} دلوقتي ${round(now.temp)} درجة، وحاسس إنه ${round(now.feels)}، و${sky(now.code)}. النهاردة من ${round(today.min)} لـ ${round(today.max)} درجة.`;
}

type Geo = { results?: Array<{ name: string; latitude: number; longitude: number; country?: string }> };

/** null when the place is unknown or the network is out: the caller falls back to the model. */
export async function weatherAnswer(said: string, fetcher: typeof fetch = fetch): Promise<string | null> {
  const place = weatherPlace(said);
  if (!place) return null;
  try {
    const geo = await fetcher(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1&language=ar`,
      { signal: AbortSignal.timeout(8000) },
    ).then((r) => (r.ok ? (r.json() as Promise<Geo>) : { results: [] }));
    const at = geo.results?.[0];
    if (!at) return null;
    const f = await fetcher(
      `https://api.open-meteo.com/v1/forecast?latitude=${at.latitude}&longitude=${at.longitude}` +
        '&current=temperature_2m,apparent_temperature,weather_code' +
        '&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1',
      { signal: AbortSignal.timeout(8000) },
    ).then((r) => (r.ok ? r.json() : null));
    if (!f?.current || !f?.daily) return null;
    return weatherSentence(
      at.name,
      { temp: f.current.temperature_2m, feels: f.current.apparent_temperature, code: f.current.weather_code },
      { max: f.daily.temperature_2m_max?.[0], min: f.daily.temperature_2m_min?.[0] },
    );
  } catch {
    return null;
  }
}
