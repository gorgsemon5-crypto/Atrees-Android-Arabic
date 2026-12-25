/**
 * The PC app speaks Arabic like the phone does. It is one product, and the person
 * it is made for should not have to read setup steps in a second language.
 * Set localStorage 'atrees.pc.lang' to 'en' to read it in English instead.
 */
/** Called once per render; it reads a single key, so it is cheap enough for that. */
export function pcIsArabic(): boolean {
  try {
    return localStorage.getItem('atrees.pc.lang') !== 'en';
  } catch {
    return true; // no storage: Arabic is still the right default for this app
  }
}
