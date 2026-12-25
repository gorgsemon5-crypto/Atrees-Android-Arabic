/**
 * The command runner: he types or says a command, it runs in Termux exactly as given, and the
 * real output and exit code come back. Nothing is chosen here, nothing is chained, nothing runs
 * that he did not ask for.
 */
import { invoke } from '@tauri-apps/api/core';

export type Output = { done: boolean; text: string; exit?: number };
export type RunLog = { command: string; heard?: string; at: number; exit?: number };

const phone = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
const KEY = 'atrees-runs';

/** sent: Termux took it. why: the reason it did not, as the Android side names it. */
export type RunSend = { sent: boolean; why?: string };

export const runCommand = (command: string): Promise<RunSend> =>
  phone()
    ? invoke<{ sent: boolean }>('plugin:atreesrunner|run', { command })
        .then((r) => ({ sent: r.sent }), (e) => ({ sent: false, why: String(e) }))
    : Promise.resolve({ sent: false, why: 'web' });

export const readOutput = (): Promise<Output> =>
  phone()
    ? invoke<Output>('plugin:atreesrunner|output').catch(() => ({ done: false, text: '' }))
    : Promise.resolve({ done: false, text: '' });

/** Installs what he named, only when he says yes. */
export const installPackages = (names: string[]): Promise<boolean> =>
  phone() ? invoke('plugin:atreesrunner|install', { packages: names.join(' ') }).then(() => true, () => false) : Promise.resolve(false);

/** The package a missing command comes from, when the name is not the package itself. */
export const PACKAGE_OF: Record<string, string> = {
  msfconsole: 'metasploit',
  'aircrack-ng': 'aircrack-ng',
  whois: 'whois',
  dig: 'dnsutils',
  host: 'dnsutils',
  nslookup: 'dnsutils',
  python3: 'python',
  pip: 'python',
  sqlmap: 'sqlmap',
};

export const logRun = (entry: RunLog): void => {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '[]') as RunLog[];
    localStorage.setItem(KEY, JSON.stringify([...all.slice(-40), entry]));
  } catch {
    // nothing remembered, nothing broken
  }
};

export const readLog = (): RunLog[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as RunLog[];
  } catch {
    return [];
  }
};

/** The install line for a command that is not there, or null when the name is the package. */
export function installLine(missing: string): string {
  const pkg = PACKAGE_OF[missing] ?? missing;
  return `pkg install -y ${pkg}`;
}
