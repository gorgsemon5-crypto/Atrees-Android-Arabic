import { describe, expect, it } from 'vitest';
import { ASSISTANT_NAME, ASSISTANT_NAME_AR, hasWakeWord } from './assistantIdentity';

describe('Atrees assistant identity', () => {
  it('uses the chosen English and Arabic display names', () => {
    expect(ASSISTANT_NAME).toBe('Atrees');
    expect(ASSISTANT_NAME_AR).toBe('عتريس');
  });

  it.each([
    'Atrees, open WhatsApp',
    'Atris turn on the flashlight',
    '3atrees set an alarm',
    'يا عتريس شغل الكشاف',
    'عتريس افتح الإعدادات',
    'Ultron, help me', // compatibility alias for existing users
    // What recognition actually returns for an Egyptian accent.
    'عتريص شغل الكشاف',
    'عترس افتح الإعدادات',
    'اتريس قولي الجو عامل إيه',
    'يا أتريس وقف المزيكا',
  ])('recognizes a call name: %s', (text) => expect(hasWakeWord(text)).toBe(true));

  it.each(['Open WhatsApp', 'Is the assistant ready?', 'عتبة الباب'])('does not match unrelated text: %s', (text) => expect(hasWakeWord(text)).toBe(false));
});
