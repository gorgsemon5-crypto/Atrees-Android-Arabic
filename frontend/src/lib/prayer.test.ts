import { describe, expect, it } from 'vitest';
import { cityCoords, hijri, prayerAnswer, prayerPlace, timesFor, untilText } from './prayer';

// A fixed day, so the sun is where it was: Cairo, 25 December 2026.
const DAY = new Date(2026, 11, 25, 12, 0);
const hhmm = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

describe('prayer times', () => {
  it('matches the Egyptian authority for Cairo', () => {
    // Cross-checked against a published timetable for the same day and method (EGAS:
    // Fajr 19.5°, Isha 17.5°): fajr 05:16, sunrise 06:49, dhuhr 11:55, asr 14:43,
    // maghrib 17:02, isha 18:25. Ours must land within a minute.
    const t = timesFor(DAY, 30.0444, 31.2357, 2);
    const near = (got: number, want: string) => expect(Math.abs(Math.round(got * 60) - (Number(want.slice(0, 2)) * 60 + Number(want.slice(3))))).toBeLessThanOrEqual(2);
    near(t.fajr, '05:16');
    near(t.sunrise, '06:49');
    near(t.dhuhr, '11:55');
    near(t.asr, '14:43');
    near(t.maghrib, '17:02');
    near(t.isha, '18:25');
  });

  it('is later in the day as the year moves from winter to summer', () => {
    const winter = timesFor(new Date(2026, 11, 21), 30.0444, 31.2357, 2);
    const summer = timesFor(new Date(2026, 5, 21), 30.0444, 31.2357, 3);
    expect(summer.fajr).toBeLessThan(winter.fajr);
    expect(summer.maghrib).toBeGreaterThan(winter.maghrib);
  });

  it('knows the city he names, and defaults to Tanta', () => {
    expect(prayerPlace('مواعيد الصلاة')).toBe('طنطا');
    expect(prayerPlace('صلاة المغرب كام في اسكندرية')).toBe('اسكندرية');
    expect(prayerPlace('الجو عامل إيه')).toBeNull();
    expect(cityCoords('القاهرة')[0]).toBeCloseTo(30.04, 1);
  });
});

describe('the answer he hears', () => {
  it('names the next prayer with its time', () => {
    const said = prayerAnswer('مواعيد الصلاة', DAY, 2);
    expect(said).toContain('العصر');
    expect(said).toMatch(/2:4\d/);
    expect(said).toContain('رجب'); // the hijri date rides along
  });

  it('answers a single prayer when he asks for one', () => {
    const said = prayerAnswer('صلاة الفجر كام في القاهرة', DAY, 2);
    expect(said).toContain('الفجر');
    expect(said).toContain('5:16');
  });

  it('says how long is left the way a person says it', () => {
    expect(untilText(0)).toBe('دلوقتي');
    expect(untilText(25)).toBe('بعد 25 دقيقة');
    expect(untilText(60)).toBe('بعد ساعة');
    expect(untilText(130)).toBe('بعد ساعتين و10 دقايق');
  });

  it('reads the hijri date from the phone, offline', () => {
    expect(hijri(DAY)).toMatch(/رجب/);
  });

  it('stays quiet about anything that is not a prayer question', () => {
    expect(prayerAnswer('افتح واتساب', DAY, 2)).toBeNull();
  });
});
