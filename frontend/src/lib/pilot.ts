/** Pilot on the phone: PilotService.kt reads the screen and taps; this hands it the request and the AIs to ask. */
import { invoke } from '@tauri-apps/api/core';
import { errorText, gemmaState, pcKeys, routes } from './brain';
import type { PhoneLink } from './phone';

/** old: Android 10 or earlier. off: not allowed yet in Android's Accessibility settings. */
export const pilotState = (): Promise<'old' | 'off' | 'stale' | 'ready'> =>
  invoke<{ state: 'old' | 'off' | 'stale' | 'ready' }>('plugin:ultronpilot|state').then((r) => r.state, () => 'old');
export const allowPilot = () => invoke('plugin:ultronpilot|allow').catch(() => undefined);

/** Whether a phone request asks Atrees to operate an app rather than explain something. */
export function shouldUsePilot(request: string): boolean {
  const text = request.trim().toLocaleLowerCase();
  if (!text) return false;
  // Questions asking for instructions are conversation, not permission to manipulate the UI.
  if (/^(?:how (?:do|can|should) i|how to|what is the way to)\b/u.test(text) || /^(?:ازاي|إزاي|كيف|ما طريقة|اشرح لي|علمني)(?:\s|$)/u.test(text)) return false;
  return /\b(?:open|launch|click|tap|press|scroll|type|send|post|reply|follow|like|install|uninstall|delete|remove|change|switch|turn on|turn off|set|book|order|buy|play|pause|search in|find in|go to)\b|(?:افتح|افتحلي|تفتح|شغّل|شغل|اضغط|دوس|مرر|اسحب|اكتب|ابعت|ابعث|أرسل|ارسل|انشر|رد على|اعمل لايك|تابع|ثبت|ثبّت|احذف|امسح|اقفل|أقفل|فعّل|فعل|غيّر|غير|حوّل|حول|اضبط|ظبط|احجز|اطلب|اشتري|شغّل|شغل|ابحث داخل|دوّر في)/iu.test(text);
}

/** The clouds that may drive, in your order. Gemma is too slow for it, so it never does. */
export const pilotRoutes = (link: PhoneLink, pc = pcKeys()) =>
  routes(link, pc, [], null, false, { temperature: 0, max_tokens: 400 }, true).flatMap((r) =>
    'url' in r ? [{ url: r.url, key: r.key, body: JSON.stringify(r.body) }] : [],
  );

/**
 * Why there is no brain for this request, in his terms. A key that is saved but switched off,
 * a key that is not there at all, and a key that is there but did not answer are three
 * different problems, and only one of them is fixed by adding another key.
 */
async function noBrain(link: PhoneLink): Promise<string> {
  const providers = ['google', 'nvidia', 'openrouter'] as const;
  const has = providers.filter((p) => !!link[p] || !!pcKeys()[p]);
  const off = providers.filter((p) => link.off.includes(p));
  const open = has.filter((p) => !off.includes(p));
  // Gemma answers in the chat, but it does not drive the phone. Saying that is the difference
  // between "it is broken" and "this is what it can do".
  const gemma = await gemmaState().catch(() => null);
  if (!has.length && gemma?.state === 'ready')
    return 'الطلب ده محتاج حد يشوف الشاشة ويقرر، وموديل Gemma اللي على الموبايل بيرد على الكلام بس ومش بيدير تطبيقات تانية. اللي الموبايل بيعمله لوحده: «افتح يوتيوب»، «ابحث عن … في يوتيوب»، «خد سكرين شوت»، «شغّل أغنية». ولو عايز طلبات الشاشة تشتغل، ضيف مفتاح مجاني من الإعدادات ← الذكاء الاصطناعي والمفاتيح.';
  if (!has.length)
    return 'الطلب ده محتاج يشوف الشاشة ويقرر، ومفيش عقل متاح: مفيش مفتاح متسجل ولا موديل Gemma متحمّل. ضيف مفتاح مجاني (جوجل مجاني) من الإعدادات ← الذكاء الاصطناعي والمفاتيح، أو نزّل موديل Gemma من نفس الصفحة. واللي الموبايل بيعمله لوحده: «افتح يوتيوب»، «ابحث عن … في يوتيوب»، «خد سكرين شوت».';
  if (!open.length)
    return `عندك مفتاح ${has.join(' و')}، بس المزود مقفول من الإعدادات. افتحه من الإعدادات ← الذكاء الاصطناعي والمفاتيح، وأنا هشتغل.`;
  return `مفاتيحك (${open.join(' و')}) موجودة، بس مفيش موديل منها رد على الطلب ده دلوقتي. جرّب تاني بعد لحظة، أو من الإعدادات ← الذكاء الاصطناعي والمفاتيح اتأكد إن المفتاح شغال، أو نزّل موديل Gemma اللي على الموبايل.`;
}

/** Does the request; resolves to what Ultron says at the end. */
export async function fly(request: string, link: PhoneLink, signal: AbortSignal): Promise<string> {
  // No early return when there is no key: opening the app he named needs no AI at all, and
  // the phone answers in Arabic about the rest. Stopping here made an Arabic command look
  // like a failure even when the app could have been opened.
  const ways = pilotRoutes(link);
  const halt = () => void invoke('plugin:ultronpilot|halt').catch(() => undefined);
  signal.addEventListener('abort', halt);
  try {
    return (await invoke<{ said: string }>('plugin:ultronpilot|fly', { request, routes: ways })).said;
  } catch (e) {
    // Each reason has its own sentence: telling him to switch on something that is already on
    // sends him to the same screen twice and teaches him nothing.
    const why = errorText(e).trim();
    // Regex, not equality: a rejection may arrive wrapped ("off", "Error: off"), and the
    // message he gets must not depend on which shape it took.
    if (/\boff\b/.test(why) && !/stale/.test(why)) return 'الوصول مقفول في إعدادات أندرويد. من إعدادات الموبايل ← إعدادات الوصول، شغّل «عتريس»، وبعدها اكتب الطلب تاني.';
    if (/stale/.test(why)) return '«عتريس» مفعّل في إعدادات الوصول، بس أندرويد لسه ما ربطهوش بعد آخر تحديث. افتح إعدادات الوصول، اقفل «عتريس» وشغّله تاني، وأنا هشتغل على طول.';
    if (/no AI/i.test(why)) return noBrain(link);
    return `مش قادر أشتغل جوه التطبيقات دلوقتي (السبب: ${why || 'مش معروف'}). لو التحكم شغال في إعدادات الوصول، ابعتلي الجملة دي.`;
  } finally {
    signal.removeEventListener('abort', halt);
  }
}
