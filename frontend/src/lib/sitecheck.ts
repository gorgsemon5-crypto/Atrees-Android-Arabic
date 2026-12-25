/**
 * «افحص موقعي»: his own site, read the way a visitor on a phone meets it.
 *
 * The phone fetches the page itself (SiteCheckPlugin.kt), so nothing goes through a paid
 * service, no key is involved, and only the address he gives is touched.
 */
import { invoke } from '@tauri-apps/api/core';

export type Finding = { kind: string; ok: boolean; text: string };
export type SiteReport = { ok: boolean; url?: string; reason?: string; findings?: Finding[] };

const phone = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

const KEY = 'atrees-site';
/** The site he told us is his. */
export const mySite = (): string => {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
};
export const setMySite = (url: string): void => {
  try {
    url.trim() ? localStorage.setItem(KEY, url.trim()) : localStorage.removeItem(KEY);
  } catch {
    // Private mode: it is not remembered, nothing else breaks.
  }
};

export const checkSite = (url: string): Promise<SiteReport> =>
  phone()
    ? invoke<SiteReport>('plugin:atreessite|check', { url }).catch(() => ({ ok: false, reason: 'unreachable' }))
    : Promise.resolve({ ok: false, reason: 'phone' });

/** What he hears back, in his dialect, one line per thing that matters. */
export function reportInArabic(r: SiteReport): string {
  if (!r.ok) {
    return r.reason === 'phone'
      ? 'الفحص بيشتغل على الموبايل بس.'
      : 'الموقع مش راضي يفتح من هنا. اتأكد من العنوان، أو إن الموقع شغال.';
  }
  const f = r.findings ?? [];
  const good = f.filter((x) => x.ok).length;
  const bad = f.filter((x) => !x.ok);
  const head = bad.length === 0 ? `موقعك تمام: ${good} حاجة كلها مظبوطة.` : `موقعك فيه ${bad.length} حاجة محتاجة شغل، و${good} مظبوطة.`;
  return [head, ...bad.map((x) => `• ${x.text}`)].join('\n');
}
