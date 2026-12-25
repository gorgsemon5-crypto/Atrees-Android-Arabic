import { beforeEach, describe, expect, it } from 'vitest';
import { orbStatus, orbWanted, showOrb, wantOrb } from './orb';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as Storage;
});

describe('the floating orb', () => {
  it('stays off until he turns it on, and remembers his choice', () => {
    expect(orbWanted()).toBe(false);
    wantOrb(true);
    expect(orbWanted()).toBe(true);
    wantOrb(false);
    expect(orbWanted()).toBe(false);
  });

  it('survives a phone with no storage rather than crashing the app', () => {
    (globalThis as unknown as { localStorage: unknown }).localStorage = {
      getItem: () => {
        throw new Error('private mode');
      },
      setItem: () => {
        throw new Error('private mode');
      },
      removeItem: () => {
        throw new Error('private mode');
      },
    };
    expect(orbWanted()).toBe(false);
    expect(() => wantOrb(true)).not.toThrow();
  });

  it('answers "off" off the phone, where there is no orb', async () => {
    expect(await orbStatus()).toEqual({ canDraw: false, running: false, state: 'idle' });
    expect(await showOrb()).toBe(false);
  });
});
