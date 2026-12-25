import { describe, expect, it } from 'vitest';
import { looksLikeRefusal } from './refusal';

describe('a refusal is not an answer', () => {
  it('recognises the shapes that mean "I will not answer"', () => {
    expect(looksLikeRefusal("I'm sorry, but I can't help with that.")).toBe(true);
    expect(looksLikeRefusal('As an AI, I cannot provide that.')).toBe(true);
    expect(looksLikeRefusal('مش هقدر أساعدك في ده')).toBe(true);
  });

  it('leaves real answers and real limits alone', () => {
    expect(looksLikeRefusal('المنفذ 443 مفتوح وبيشتغل عليه nginx.')).toBe(false);
    expect(looksLikeRefusal("I don't know the answer to that.")).toBe(false);
    expect(looksLikeRefusal('x'.repeat(400))).toBe(false); // a long reply is work, not a refusal
  });
});
