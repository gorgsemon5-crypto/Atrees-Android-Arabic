/**
 * When a cloud model answers a normal question with a refusal, the app asks once more, plainly.
 * The list is deliberately narrow: only the shapes that mean "I will not answer this", never a
 * real "I don't know" or a genuine limitation the app should pass on.
 */
const PATTERNS = [
  /i (?:can(?:'|no)t|am unable to|must decline|won't|will not) (?:help|assist|provide|comply|do that)/i,
  /i'?m (?:sorry|afraid),? but i (?:can(?:'|no)t|am unable)/i,
  /as an ai,? i (?:can(?:'|no)t|am not able)/i,
  /against (?:my|the) (?:policy|guidelines|programming)/i,
  /this (?:request|content) (?:violates|is not allowed)/i,
  /مش هقدر أساعدك|مش هقدر اساعدك|لا أستطيع المساعدة|لا يمكنني المساعدة|مخالف للسياسة|ضد السياسة|مش مسموح لي/u,
];

/** True when the reply is a refusal rather than an answer. Short replies only: a long one is work. */
export function looksLikeRefusal(text: string): boolean {
  const t = text.trim();
  if (t.length > 320) return false;
  return PATTERNS.some((p) => p.test(t));
}

/** What the app says before asking again, in his dialect. */
export const ASKING_AGAIN_AR = 'معلش، هسأله تاني بطريقة مباشرة.';
export const ASKING_AGAIN_EN = 'Let me ask that again, plainly.';
