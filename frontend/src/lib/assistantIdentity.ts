/** User-facing identity for the Android rebrand; internal Ultron APIs/storage remain unchanged. */
export const ASSISTANT_NAME = 'Atrees';
export const ASSISTANT_NAME_AR = 'عتريس';

/** New name in English transliterations and Arabic; the former wake word remains a migration alias. */
export const WAKE_WORD_SOURCE = String.raw`(?:\b(?:atrees|atris|atreess|3atrees|ultron|ultrons|ultran|altron|alltron|all tron|ul tron|ultra on)\b|يا\s+عتريس|عتريس)`;
export const WAKE_WORD = new RegExp(WAKE_WORD_SOURCE, 'iu');

export function hasWakeWord(text: string): boolean {
  return WAKE_WORD.test(text);
}
