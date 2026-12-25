import { describe, expect, it } from 'vitest';
import { parseCommand } from './commands';
import { lookCommand } from './phone';

// The sentences he actually used on the phone, measured rather than assumed.
const SAID = [
  'يا عتريس',
  'افتح واتساب',
  'شغل الكشاف على هاتفي',
  'فكرني بعد ساعة أتصل بماما',
  'الجو عامل إيه في طنطا',
];

describe('what he says', () => {
  it('reports where each sentence lands', () => {
    const rows = SAID.map((s) => {
      const c = parseCommand(s, false, new Date('2026-12-25T09:00:00'));
      return `${s} => ${c ? JSON.stringify(c) : 'no command'}${lookCommand(s) ? ' (look)' : ''}`;
    });
    expect(rows.join('\n')).toBe('PROBE');
  });
});
