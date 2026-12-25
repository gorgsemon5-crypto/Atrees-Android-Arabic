import { describe, expect, it } from 'vitest';
import { isStopWord } from './stopWords';

describe('isStopWord', () => {
  it.each(['stop', 'Stop.', 'Ultron stop', 'ok stop', 'wait', 'enough'])('stops for %s', (said) => {
    expect(isStopWord(said)).toBe(true);
  });

  it.each(['بس', 'كفاية', 'استنى', 'اسكت', 'بلاش', 'يا عتريس بس', 'قف', 'أوقف', 'بس يا عتريس', 'كفايه!'])(
    'stops for the Arabic %s',
    (said) => expect(isStopWord(said)).toBe(true),
  );

  it.each(['بسرعة', 'استنى شوية عشان أفتح الملف', 'عايز أعرف السعر', 'stop the music later'])(
    'does not stop for %s',
    (said) => expect(isStopWord(said)).toBe(false),
  );
});
