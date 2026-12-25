/** Hindi words people type or say in Latin letters. None of them is an English word. */
const HINGLISH =
  /\b(kya|kyu|kyun|kyon|hai|hain|nahi|nahin|mujhe|mera|meri|mere|tum|tumhara|aap|aapka|kaise|kaisa|kaun|kahan|kab|karo|karna|kar|raha|rahi|rahe|batao|bata|chahiye|accha|acha|theek|thik|haan|abhi|yaar|bhai|kitna|kitne|aur|mein|hoon|gaya|dikhao|chalao|kholo|bolo|suno|aaj|kal|mausam)\b/gi;

/** Is this sentence Hindi? One Hindi name in an English sentence doesn't make it Hindi. */
export function isHindi(text: string): boolean {
  const words = text.match(/[\p{L}\p{M}]+/gu) ?? [];
  const deva = words.filter((w) => /[\u0900-\u097f]/.test(w)).length;
  return deva > 0 && deva >= words.length / 3;
}

/** Arabic text (including mixed Arabic/Latin messages), excluding a lone Arabic name in an English sentence. */
export function isArabic(text: string): boolean {
  const words = text.match(/[\p{L}\p{M}]+/gu) ?? [];
  if (!words.length) return false;
  const arabic = words.filter((w) => /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/u.test(w)).length;
  return arabic > 0 && arabic >= words.length / 3;
}

/** Added to the rules for one answer: the language of what was just said, so earlier talk in another one doesn't decide. */
export function replyIn(said: string, lang: string): string {
  // Arabic is the one language where the recogniser, not the user, decides what the model
  // sees: an Egyptian sentence often comes back in Latin letters. That transcript read as
  // English, so the answer came back in English - exactly what he heard.
  if (lang === 'ar-EG') {
    const latin = /[A-Za-z]/.test(said) && !isArabic(said);
    return latin
      ? ' الجملة وصلتك مكتوبة بحروف لاتينية لأن تحويل الصوت سمعها غلط، مش لأنه اتكلم إنجليزي. افترض إنه قالها بالمصري، خمّن أقرب معنى ونفّذه، ورد بالعربي المصري بالحروف العربية. ممنوع ترد بالإنجليزي أو تطلب منه يعيد.'
      : ' مهم: كل ردك بالعربي المصري وبالحروف العربية، مهما كانت لغة السؤال.';
  }
  if (/^(hi-IN|pt-BR|ar-(SA|AE))$/.test(lang)) return ''; // explicitly selected in Settings
  const words = said.match(/[\p{L}\p{M}]+/gu) ?? [];
  if (!words.length) return '';
  if (isArabic(said)) return ' The user just spoke Arabic. Answer in clear Arabic, using Arabic script; if the user uses Egyptian colloquial Arabic, reply naturally in Egyptian Arabic. Do not transliterate Arabic into Latin letters.';
  const hinglish = said.match(HINGLISH)?.length ?? 0;
  if (isHindi(said) || (hinglish >= 2 && hinglish >= words.length / 4) || (hinglish === 1 && words.length <= 3))
    return ' The user just spoke Hindi: answer this in simple Hindi, in Devanagari script.';
  if (words.some((w) => /[^\p{Script=Latin}\p{M}\u0900-\u097f]/u.test(w))) return ' Answer in the language of the user’s last message.';
  return ' The user just spoke English: answer this in English only, whatever language was used earlier.';
}
