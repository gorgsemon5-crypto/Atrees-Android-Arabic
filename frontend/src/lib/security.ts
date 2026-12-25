/**
 * Security work on the domains he says are his.
 *
 * The gate is in the app (SecurityPlugin.kt): a host only becomes usable after he adds it and
 * says it is his, and the command is built on the native side from a fixed template - the host
 * is a single validated argument, never free text. Every run is logged.
 */
import { invoke } from '@tauri-apps/api/core';

export type Tool = { id: string; name: string; what: string; needs: string };
export type LogEntry = { tool: string; host: string; command: string; at: number };

const phone = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** What he can run, what it finds, and the Termux package it comes from. */
export const TOOLS: Tool[] = [
  { id: 'nmap', name: 'nmap', what: 'المنافذ المفتوحة والخدمات اللي شغالة عليها', needs: 'pkg install nmap' },
  { id: 'nikto', name: 'nikto', what: 'مشاكل معروفة في إعدادات السيرفر', needs: 'pkg install nikto' },
  { id: 'nuclei', name: 'nuclei', what: 'ثغرات معروفة بفحص القوالب الجاهزة', needs: 'pkg install nuclei' },
  { id: 'ffuf', name: 'ffuf', what: 'مسارات وصفحات مخفية', needs: 'pkg install ffuf' },
  { id: 'sqlmap', name: 'sqlmap', what: 'حقن SQL في رابط فيه باراميتر', needs: 'pkg install sqlmap' },
  { id: 'tls', name: 'الشهادة', what: 'شهادة https: مين صادرها وامتى تنتهي', needs: 'openssl (موجود في Termux)' },
  { id: 'headers', name: 'الهيدرز', what: 'هيدرز الرد: الحماية والتخزين المؤقت', needs: 'curl (موجود في Termux)' },
];

export const securityList = (): Promise<{ targets: string[]; log: LogEntry[] }> =>
  phone()
    ? invoke<{ targets: string[]; log: LogEntry[] }>('plugin:atreessecurity|list').catch(() => ({ targets: [], log: [] }))
    : Promise.resolve({ targets: [], log: [] });

export const addTarget = (host: string, owned: boolean): Promise<boolean> =>
  phone()
    ? invoke('plugin:atreessecurity|add', { host, owned }).then(
        () => true,
        () => false,
      )
    : Promise.resolve(false);

export const removeTarget = (host: string): Promise<void> =>
  phone()
    ? invoke('plugin:atreessecurity|remove', { host, owned: true }).then(
        () => undefined,
        () => undefined,
      )
    : Promise.resolve();

export const runTool = (tool: string, host: string, path = ''): Promise<{ sent: boolean; command?: string }> =>
  phone()
    ? invoke<{ sent: boolean; command?: string }>('plugin:atreessecurity|run', { tool, host, path }).catch(() => ({ sent: false }))
    : Promise.resolve({ sent: false });
