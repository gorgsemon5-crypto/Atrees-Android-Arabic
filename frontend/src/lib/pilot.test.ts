import { expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ calls: [] as [string, unknown][], fail: false }));
vi.mock('@tauri-apps/api/core', () => ({
  Channel: class {},
  invoke: async (c: string, a: unknown) => {
    native.calls.push([c, a]);
    if (native.fail) throw { message: 'off' }; // as Android's plugins do
    return { said: 'Alarm set.' };
  },
}));

import { loadLink } from './phone';
import { fly, pilotRoutes, shouldUsePilot } from './pilot';

const NV = `nvapi-${'a'.repeat(40)}`;
const link = { ...loadLink(), nvidia: NV, gemmaFirst: true };

it('hands the request and only cloud AIs to the phone', async () => {
  expect(pilotRoutes(link, {}).every((r) => r.url.startsWith('https://') && r.key === NV)).toBe(true);
  expect(pilotRoutes(link, {}).length).toBeGreaterThan(0);
  // A model that can find its way around a phone, not the light one that taps at random.
  expect(JSON.parse(pilotRoutes(link, {})[0].body).model).toBe('nvidia/nemotron-3.5-super-vl-120b-a12b');
  expect(await fly('set an alarm', link, new AbortController().signal)).toBe('Alarm set.');
  expect(native.calls[0]).toMatchObject(['plugin:ultronpilot|fly', { request: 'set an alarm' }]);
});

it('says what is missing, in Arabic', async () => {
  native.calls.length = 0;
  native.fail = true;
  // Accessibility off is the phone's own answer, and it comes back in Arabic.
  expect(await fly('x', link, new AbortController().signal)).toContain('مقفول');
  native.fail = false;
  native.calls.length = 0;
  // No key at all still reaches the phone: opening the app he named needs no AI, and the
  // phone decides what to say about the rest.
  expect(await fly('x', { ...link, nvidia: '' }, new AbortController().signal)).toBe('Alarm set.');
  expect(native.calls[0][0]).toBe('plugin:ultronpilot|fly');
});

it('routes app actions to Pilot but keeps how-to questions in chat', () => {
  expect(shouldUsePilot('open WhatsApp and send a message')).toBe(true);
  expect(shouldUsePilot('How do I open WhatsApp?')).toBe(false);
  expect(shouldUsePilot('افتح واتساب وابعت رسالة')).toBe(true);
  expect(shouldUsePilot('ازاي افتح واتساب؟')).toBe(false);
  expect(shouldUsePilot('ما الطقس اليوم؟')).toBe(false);
});
