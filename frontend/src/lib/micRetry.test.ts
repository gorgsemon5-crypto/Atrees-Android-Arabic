import { describe, expect, it } from 'vitest';
import { FIRST_PAUSE_MS, INSTANT_EMPTIES_BEFORE_STOP, LONGEST_PAUSE_MS, emptyTurnDelay, instantEmpty } from './micRetry';

describe('reopening the phone microphone after a silent turn', () => {
  it('waits longer after every silent turn, and never past the ceiling', () => {
    expect(emptyTurnDelay(1)).toBe(300);
    expect(emptyTurnDelay(2)).toBe(600);
    expect(emptyTurnDelay(3)).toBe(1_200);
    expect(emptyTurnDelay(4)).toBe(2_400);
    expect(emptyTurnDelay(5)).toBe(4_800);
    expect(emptyTurnDelay(6)).toBe(LONGEST_PAUSE_MS);
    expect(emptyTurnDelay(500)).toBe(LONGEST_PAUSE_MS);
  });

  it('starts at the first pause for a missing or nonsensical count', () => {
    expect(emptyTurnDelay(0)).toBe(FIRST_PAUSE_MS);
    expect(emptyTurnDelay(-3)).toBe(FIRST_PAUSE_MS);
    expect(emptyTurnDelay(Number.NaN)).toBe(FIRST_PAUSE_MS);
  });

  it('calls an empty turn that comes back in a blink a refusal, not silence', () => {
    expect(instantEmpty(12)).toBe(true);
    expect(instantEmpty(699)).toBe(true);
    expect(instantEmpty(700)).toBe(false);
    expect(instantEmpty(5_000)).toBe(false);
  });

  it('stops the loop after a handful of instant empties in a row', () => {
    expect(INSTANT_EMPTIES_BEFORE_STOP).toBe(5);
  });
});
