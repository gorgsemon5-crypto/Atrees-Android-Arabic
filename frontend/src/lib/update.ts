/**
 * New versions of the phone app, straight from this project's releases on GitHub.
 * UpdatePlugin.kt downloads the file, checks it, and opens Android's installer.
 */
import { Channel, invoke } from '@tauri-apps/api/core';

type Asset = { name: string; size: number; digest?: string | null; browser_download_url: string };
export type Release = { tag_name: string; body?: string | null; draft?: boolean; assets: Asset[] };
export type Update = { version: string; url: string; sha256: string; mb: number; news: string[]; patchUrl?: string; patchMb?: number };
type Phone = { version: string; abis: string[]; ready: string };

// This project's own releases: a fork must never offer its users upstream's APKs,
// which carry another package id and another signature.
const RELEASES = 'https://api.github.com/repos/gorgsemon5-crypto/Atrees-Android-Arabic/releases?per_page=30';
const CHIP: Record<string, string> = { 'arm64-v8a': 'arm64', x86_64: 'x86_64' };
const HOUR = 3600_000;

const numbers = (v: string) => v.split(/[.-]/, 3).map((n) => parseInt(n, 10) || 0);
export const isNewer = (a: string, b: string): boolean => {
  const [x, y] = [numbers(a), numbers(b)];
  const i = [0, 1, 2].find((n) => x[n] !== y[n]);
  return i !== undefined && x[i] > y[i];
};

/** Up to four short lines from the release's "New" and "Fixed" lists, as plain text. */
export function whatsNew(body: string): string[] {
  const out: string[] = [];
  let on = false;
  for (const line of body.split(/\r?\n/)) {
    if (/^#+\s/.test(line)) on = /^#+\s*(new|fixed|what.s new)\b/i.test(line);
    const item = on && /^[-*]\s+(.+)/.exec(line)?.[1];
    if (!item) continue;
    const text = (/^\*\*(.+?)\*\*/.exec(item)?.[1] ?? item.split(/(?<=[.:])\s/)[0]).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').replace(/[.:]$/, '');
    out.push(text.length > 90 ? `${text.slice(0, 88).trimEnd()}…` : text);
  }
  return out.slice(0, 4);
}

/** The newest Android version that is newer than yours and made for your phone's chip. */
export function pick(releases: Release[], phone: Pick<Phone, 'version' | 'abis'>): Update | null {
  let best: Update | null = null;
  for (const r of releases) {
    const version = /^android-v(\d+\.\d+\.\d+)/.exec(r.tag_name)?.[1];
    if (!version || r.draft || !isNewer(version, best?.version ?? phone.version)) continue;
    const file = phone.abis.map((abi) => r.assets.find((a) => CHIP[abi] && a.name.endsWith(`-${CHIP[abi]}.apk`))).find(Boolean);
    const sha256 = file?.digest?.replace(/^sha256:/, '');
    if (file && sha256) {
      // A patch from the version he is running: a few megabytes instead of the whole file.
      const patch = r.assets.find((a) => a.name === `patch-${phone.version}-to-${version}.bin`);
      const small = patch && patch.size < file.size / 2;
      best = {
        version,
        url: file.browser_download_url,
        sha256,
        // What he will actually download: the patch when there is one.
        mb: small ? Math.max(1, Math.round(patch.size / 1e6)) : Math.round(file.size / 1e6),
        news: whatsNew(r.body ?? ''),
        patchUrl: small ? patch.browser_download_url : undefined,
        patchMb: small ? Math.max(1, Math.round(patch.size / 1e6)) : undefined,
      };
    }
  }
  return best;
}

export const phoneApp = (): Promise<Phone> => invoke<Phone>('plugin:ultronupdate|state');

/** Asks GitHub. It sees your internet address and nothing else about you. */
export async function findUpdate(phone: Phone): Promise<Update | null> {
  const r = await fetch(RELEASES, { signal: AbortSignal.timeout(15_000), headers: { Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  const u = pick((await r.json()) as Release[], phone);
  localStorage.setItem('ultron.update.checked', String(Date.now()));
  localStorage.setItem('ultron.update.found', JSON.stringify(u));
  return u;
}

/** What the last look found, until you have it. */
export function lastFound(phone: Pick<Phone, 'version'>): Update | null {
  try {
    const u = JSON.parse(localStorage.getItem('ultron.update.found') ?? 'null') as Update | null;
    return u && isNewer(u.version, phone.version) ? u : null;
  } catch {
    return null;
  }
}

/**
 * By itself: when you open Ultron or come back to it, at most every six hours. An update found
 * without a patch is looked at again at once: the release is published a minute before its patch
 * is uploaded, and a check that ran in that gap would otherwise keep him on the full download for
 * six hours. One request, and the next look finds the small one.
 */
export function checkIsDue(now = Date.now()): boolean {
  try {
    const found = JSON.parse(localStorage.getItem('ultron.update.found') ?? 'null') as Update | null;
    if (found && !found.patchUrl) return true;
  } catch {
    // an unreadable record is no reason to skip the look
  }
  return Math.abs(now - Number(localStorage.getItem('ultron.update.checked') ?? 0)) > 6 * HOUR;
}

/** "Later" keeps the pop-up away for a day. A newer version asks again at once. */
export const later = (version: string, now = Date.now()) => localStorage.setItem('ultron.update.later', JSON.stringify([version, now]));
export function mayAsk(version: string, now = Date.now()): boolean {
  try {
    const [v, at] = JSON.parse(localStorage.getItem('ultron.update.later') ?? '[]');
    return v !== version || now - at > 24 * HOUR;
  } catch {
    return true;
  }
}

export function download(u: Update, onPercent: (n: number) => void): Promise<void> {
  const onData = new Channel<{ percent: number }>();
  onData.onmessage = (m) => onPercent(m.percent);
  return invoke('plugin:ultronupdate|get', { url: u.url, sha256: u.sha256, mb: u.mb, onData });
}
export function downloadPatch(u: Update, onPercent: (n: number) => void): Promise<void> {
  const onData = new Channel<{ percent: number }>();
  onData.onmessage = (m) => onPercent(m.percent);
  return invoke('plugin:ultronupdate|patch', { url: u.patchUrl, sha256: u.sha256, mb: u.patchMb ?? 0, onData });
}
export const install = (): Promise<void> => invoke('plugin:ultronupdate|install');
