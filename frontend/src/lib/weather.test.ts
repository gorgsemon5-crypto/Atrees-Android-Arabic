import { describe, expect, it } from 'vitest';
import { HOME, sky, weatherPlace, weatherSentence } from './weather';

describe('weather questions', () => {
  it.each([
    ['الجو عامل إيه في طنطا؟', 'طنطا'],
    ['الجو عامل ايه في القاهرة', 'القاهرة'],
    ['الطقس في الإسكندرية النهاردة', 'الإسكندرية'],
    ['حالة الجو بكرة', HOME],
    ['هتمطر النهاردة؟', HOME],
  ])('%s -> %s', (said, want) => expect(weatherPlace(said)).toBe(want));

  it.each(['افتح واتساب', 'فكرني بعد ساعة', 'قولي نكتة'])('leaves it alone: %s', (said) => {
    expect(weatherPlace(said)).toBeNull();
  });

  it('falls back to home when no place is named', () => {
    expect(weatherPlace('الجو عامل إيه؟')).toBe(HOME);
  });

  it('says it the way a person would', () => {
    expect(weatherSentence('طنطا', { temp: 17.5, feels: 16.6, code: 2 }, { max: 19.4, min: 11.2 }))
      .toBe('الجو في طنطا دلوقتي 18 درجة، وحاسس إنه 17، وسحب متفرقة. النهاردة من 11 لـ 19 درجة.');
  });

  it('names the sky', () => {
    expect(sky(61)).toBe('مطر خفيف');
    expect(sky(999)).toBe('جو متقلب');
  });
});
