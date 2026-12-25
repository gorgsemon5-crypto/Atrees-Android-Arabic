/**
 * The command runner: he types or says a command, it runs in Termux exactly as given, and the
 * real output and exit code come back. Nothing is chosen here, nothing is chained, nothing runs
 * that he did not ask for.
 */
import { invoke } from '@tauri-apps/api/core';

export type Output = { done: boolean; text: string; exit?: number };
export type RunLog = { command: string; at: number; exit?: number };

const phone = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
const KEY = 'atrees-runs';

export const runCommand = (command: string): Promise<boolean> =>
  phone()
    ? invoke<{ sent: boolean }>('plugin:atreesrunner|run', { command })
        .then((r) => r.sent, () => false)
    : Promise.resolve(false);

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

/** The shapes that can destroy something if they are not what he meant. */
const DESTRUCTIVE: RegExp[] = [
  /\brm\s+-[a-z]*r[a-z]*f|\brm\s+-[a-z]*f[a-z]*r/i,
  /^\s*dd\s/i,
  /\bmkfs\b/i,
  /\bchmod\s+-R\s+[0-7]{3,4}\s+\/(\s|$)/i,
  /\|\s*(sudo\s+)?(ba)?sh\b/i,
  /\bsudo\b/i,
];

/** Does this command deserve one confirmation even when he typed it himself? */
export const isDestructive = (command: string): boolean => DESTRUCTIVE.some((r) => r.test(command));

const PENDING = 'atrees-pending';

/** A command that came in by voice waits here until he confirms what was heard. */
export const setPending = (command: string): void => {
  try {
    localStorage.setItem(PENDING, command);
  } catch {
    // not remembered, not run
  }
};
export const pendingCommand = (): string => {
  try {
    return localStorage.getItem(PENDING) ?? '';
  } catch {
    return '';
  }
};
export const clearPending = (): void => {
  try {
    localStorage.removeItem(PENDING);
  } catch {
    // nothing to clear
  }
};
