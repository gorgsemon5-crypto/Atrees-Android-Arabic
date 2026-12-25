/**
 * The orb that floats over other apps (OrbService.kt, OrbView.kt on the phone).
 *
 * It is off until he turns it on in Settings, and it shows what the app is doing: idle,
 * listening, thinking, speaking. It never starts listening by itself - the app does the
 * hearing, this is the face it shows while it does.
 */
import { invoke } from '@tauri-apps/api/core';
import type { HudPhase } from './orbStates';

export type OrbStatus = { canDraw: boolean; running: boolean; state: string };

const phone = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

const KEY = 'atrees-orb-on';
/** Whether he wants the orb on. Kept on the phone, like the rest of his choices. */
export const orbWanted = (): boolean => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
export const wantOrb = (on: boolean): void => {
  try {
    on ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY);
  } catch {
    // Private mode: it stays off this time, nothing else breaks.
  }
};

/** Android's own "appear on top" switch, which it owns and we can only open. */
export const orbStatus = (): Promise<OrbStatus> =>
  phone()
    ? invoke<OrbStatus>('plugin:atreesorb|status').catch(() => ({ canDraw: false, running: false, state: 'idle' }))
    : Promise.resolve({ canDraw: false, running: false, state: 'idle' });

/**
 * Opens the screen where he allows عتريس to appear over other apps.
 * `opened` says whether Android actually showed that screen, so the page can tell him what to
 * do instead of leaving a tap with no answer at all.
 */
export type OrbAnswer = { canDraw: boolean; opened: boolean };
export const askOrb = (): Promise<OrbAnswer> =>
  phone()
    ? invoke<{ canDraw: boolean; opened?: boolean }>('plugin:atreesorb|ask')
        .then((r) => ({ canDraw: r.canDraw, opened: r.opened !== false }))
        .catch(() => ({ canDraw: false, opened: false }))
    : Promise.resolve({ canDraw: false, opened: false });

/** Shows the orb. Resolves to whether it is actually on screen. */
export const showOrb = (): Promise<boolean> =>
  phone()
    ? invoke<{ shown: boolean; reason?: string }>('plugin:atreesorb|show')
        .then((r) => r.shown)
        .catch(() => false)
    : Promise.resolve(false);

export const hideOrb = (): Promise<void> =>
  phone() ? invoke('plugin:atreesorb|hide').then(() => undefined, () => undefined) : Promise.resolve();

/** What the orb shows while the app works. Silent if the orb is off or this is not the phone. */
export const orbPhase = (phase: HudPhase): void => {
  if (phone()) void invoke('plugin:atreesorb|setState', { state: phase }).catch(() => undefined);
};

/** His voice level while he talks, 0..1, so the orb pulses with him. */
export const orbLevel = (level: number): void => {
  if (phone()) void invoke('plugin:atreesorb|setLevel', { level }).catch(() => undefined);
};
