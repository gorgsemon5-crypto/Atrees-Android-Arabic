import { describe, expect, it } from 'vitest';
import { isArabic, isHindi, replyIn } from './language';

describe('isHindi (which voice reads it)', () => {
  it.each(['आज मौसम अच्छा है', 'YouTube Music खोल दिया, sir', 'नमस्ते'])('Hindi: %s', (t) => expect(isHindi(t)).toBe(true));
  it.each(['The word is नमस्ते, it means hello to you', 'Good morning, sir', '12:30', ''])('not Hindi: %s', (t) => expect(isHindi(t)).toBe(false));
});

describe('replyIn', () => {
  it.each(['What is the weather today?', 'Call me tomorrow', 'Switch to humanoid', 'Play Tum Hi Ho by Arijit Singh on the speaker'])('English: %s', (t) =>
    expect(replyIn(t, 'en-IN')).toMatch(/in English only/),
  );
  it.each(['आज मौसम कैसा है', 'aaj mausam kaisa hai', 'mujhe batao kya time hua', 'kya hai'])('Hindi: %s', (t) =>
    expect(replyIn(t, 'en-IN')).toMatch(/in simple Hindi/),
  );
  it('leaves a language chosen in Settings alone', () => {
    expect(replyIn('What is the weather?', 'hi-IN')).toBe('');
    expect(replyIn('What is the weather?', 'pt-BR')).toBe('');
  });
  it('carries the Arabic rule on every turn, and reads a Latin transcript as misheard Arabic', () => {
    expect(replyIn('ما حالة الطقس؟', 'ar-EG')).toMatch(/بالعربي المصري/);
    // An Egyptian sentence the recogniser wrote in Latin letters is not an English sentence:
    // it used to come back answered in English.
    expect(replyIn('ma halet el gaw?', 'ar-EG')).toMatch(/حروف لاتينية/);
    expect(replyIn('ma halet el gaw?', 'ar-EG')).toMatch(/ممنوع ترد بالإنجليزي/);
  });
  it('answers Arabic in Arabic even when the saved preference is English', () => {
    expect(replyIn('ممكن تقول لي حالة الجو؟', 'en-IN')).toMatch(/answer in clear Arabic/i);
  });
  it('says nothing about numbers alone', () => expect(replyIn('12', 'en-IN')).toBe(''));
});

describe('isArabic', () => {
  it.each(['ممكن تساعدني؟', 'ما حالة الطقس اليوم؟', 'افتح WhatsApp من فضلك'])('Arabic: %s', (t) => expect(isArabic(t)).toBe(true));
  it.each(['Good morning, sir', 'The word محمد is a name', '12:30', ''])('not Arabic: %s', (t) => expect(isArabic(t)).toBe(false));
});
