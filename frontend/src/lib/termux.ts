/**
 * Termux, the honest ceiling on an unrooted phone: the terminal app he installs runs the real
 * commands, Atrees only asks it to. Nothing is bundled and nothing runs unless he asked.
 */
import { invoke } from '@tauri-apps/api/core';

export type TermuxStatus = { installed: boolean; allowed: boolean };

const phone = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export const termuxStatus = (): Promise<TermuxStatus> =>
  phone()
    ? invoke<TermuxStatus>('plugin:atreestermux|status').catch(() => ({ installed: false, allowed: false }))
    : Promise.resolve({ installed: false, allowed: false });

/** Opens Termux, or its F-Droid page when it is not installed yet. */
export const openTermux = (): Promise<string> =>
  phone()
    ? invoke<{ opened: string }>('plugin:atreestermux|open')
        .then((r) => r.opened)
        .catch(() => 'none')
    : Promise.resolve('none');

/** Asks Termux to run one command in the background. Rejects with why it could not. */
export const runInTermux = (command: string, args: string[] = [], workdir = ''): Promise<boolean> =>
  phone()
    ? invoke('plugin:atreestermux|run', { command, args, workdir, background: true }).then(
        () => true,
        () => false,
      )
    : Promise.resolve(false);

/** The line that lets Atrees hand commands to Termux, run once inside Termux itself. */
export const ALLOW_LINE =
  'mkdir -p ~/.termux && echo "allow-external-apps=true" >> ~/.termux/termux.properties && termux-reload-settings';

/** Lets Termux write where the app can read the output of a command. */
export const STORAGE_LINE = 'termux-setup-storage';

/** Android's own page for Termux, where All Files access lives. */
export const openTermuxSettings = (): Promise<boolean> =>
  phone() ? invoke<{ opened: boolean }>('plugin:atreestermux|settings').then((r) => r.opened, () => false) : Promise.resolve(false);

/** A first command that proves the bridge works and shows him what came back. */
export const TEST_LINE = 'echo "عتريس وصل" > ~/atrees-check.txt && cat ~/atrees-check.txt';
