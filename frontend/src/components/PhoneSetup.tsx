import { useEffect, useState } from 'react';
import { ArrowLeft, Check, KeyRound, Monitor, Smartphone, X } from 'lucide-react';
import { answer, cloudNames, copyPcKeys, errorText, forgetPaidPcKeys, FREE, gemmaDelete, gemmaGet, gemmaState, keyOwner, openKeyPage, pasteKey, pcKeys, tryKey, type GemmaState, type Paid, type Provider } from '../lib/brain';
import type { PhoneLink } from '../lib/phone';

export type SetupStep = 'start' | 'key' | 'gemma';
const NAMES: Record<Provider, string> = { openrouter: 'OpenRouter', nvidia: 'NVIDIA', google: 'Google', claude: 'Claude', openai: 'OpenAI' };
const BRAINS: (Provider | 'other')[] = ['openrouter', 'nvidia', 'google', 'claude', 'openai', 'other'];
const SIGN_IN: Record<Provider, string> = {
  openrouter: 'It’s free, no card needed.',
  nvidia: 'It’s free; it may ask for your phone number.',
  google: 'It’s free, no card needed, and good with photos. On the free plan Google may use what you send to improve its products. If you turned on billing there, it costs you.',
  claude: 'You pay Anthropic for what you use.',
  openai: 'You pay OpenAI for what you use.',
};
const SIGN_IN_AR: Record<Provider, string> = {
  openrouter: 'مجاني ومحتاجش كارت.',
  nvidia: 'مجاني، وممكن يطلب رقم تليفونك.',
  google: 'مجاني ومحتاجش كارت، وشاطر في الصور. في الخطة المجانية جوجل ممكن تستخدم اللي بتبعته لتحسين خدماتها. لو مفعّل الفوترة هناك، هيحسب عليك.',
  claude: 'بتدفع لـ Anthropic مقابل اللي بتستخدمه.',
  openai: 'بتدفع لـ OpenAI مقابل اللي بتستخدمه.',
};
const MAKE_AR: Record<Provider, string> = { openrouter: 'Create Key', nvidia: 'Generate API Key', google: 'Create API key', claude: 'Create Key', openai: 'Create new secret key' };
const MAKE: Record<Provider, string> = { openrouter: 'Create Key', nvidia: 'Generate API Key', google: 'Create API key', claude: 'Create Key', openai: 'Create new secret key' };

/** Gemma's download, looked at every second. */
export function useGemma(): GemmaState | null {
  const [gemma, setGemma] = useState<GemmaState | null>(null);
  useEffect(() => {
    const look = () => void gemmaState().then(setGemma);
    look();
    const id = setInterval(look, 1000);
    return () => clearInterval(id);
  }, []);
  return gemma;
}

/** First run on the phone: three ways, none needs the others. Later the same steps are pages in Settings. */
export function PhoneSetup(p: { arabic?: boolean; link: PhoneLink; step: SetupStep; onStep: (s: SetupStep) => void; onSave: (l: PhoneLink) => void; onScan: () => void; onClose: () => void }) {
  const { link, step, onStep: setStep } = p;
  const gemma = useGemma();
  const clouds = cloudNames(link);
  const ready = clouds.length > 0 || gemma?.state === 'ready';
  return (
    <div className="pu" role="dialog" aria-modal="true" aria-label={p.arabic ? 'إعداد عتريس' : 'Set up Atrees'}>
      <header>
        {step === 'start' ? <span /> : <button className="ph-ico" onClick={() => setStep('start')} aria-label={p.arabic ? "رجوع" : "Back"}><ArrowLeft size={24} /></button>}
        <button className="ph-ico" onClick={p.onClose} aria-label={p.arabic ? "اقفل الإعداد" : "Close setup"}><X size={24} /></button>
      </header>
      {step === 'start' && (
        <>
          <h2>{p.arabic ? "أفكّر إزاي؟" : "How should I think?"}</h2>
          <p>{p.arabic ? "اختار حاجة واحدة. كل اختيار ليه طريقة مجانية، وتقدر تضيف الباقي بعدين." : "Pick one. Each has a free way, and you can add the others later."}</p>
          <button className="pu-way" onClick={p.onScan}>
            <Monitor size={26} aria-hidden />
            <span><b>{p.arabic ? 'ربط حاسوبي' : 'Link my PC'}</b><small>{p.arabic ? 'بتستخدم عتريس على الكمبيوتر؟ امسح الكود، ومفاتيح الذكاء الاصطناعي وOmniRoute هييجوا معاك.' : 'Already use Atrees there? Scan its code. Your AI keys and OmniRoute come along.'}</small></span>
          </button>
          <button className="pu-way" onClick={() => setStep('key')}>
            {clouds.length ? <Check size={26} aria-hidden /> : <KeyRound size={26} aria-hidden />}
            <span><b>{p.arabic ? "مفتاح ذكاء اصطناعي" : "AI key"}</b><small>{clouds.length ? (p.arabic ? `جاهز: ${clouds.join(', ')}` : `Ready: ${clouds.join(', ')}`) : (p.arabic ? 'مجاني من OpenRouter أو NVIDIA أو Google، أو استعمل حسابك في Claude أو OpenAI.' : 'Free from OpenRouter, NVIDIA or Google. Or your own Claude or OpenAI.')}</small></span>
          </button>
          <button className="pu-way" onClick={() => setStep('gemma')}>
            {gemma?.state === 'ready' ? <Check size={26} aria-hidden /> : <Smartphone size={26} aria-hidden />}
            <span><b>{p.arabic ? "على الموبايل ده" : "On this phone"}</b><small>{gemma?.state === 'ready' ? (p.arabic ? 'جاهز: Google Gemma' : 'Ready: Google Gemma') : (p.arabic ? 'Google Gemma. من غير مفتاح، وخصوصيتك محفوظة، وشغال من غير نت. ٢٫٥ جيجا.' : 'Google Gemma. No key, private, works offline. 2.5 GB.')}</small></span>
          </button>
          <button className={ready ? 'jv-reset jv-go' : 'jv-reset'} onClick={p.onClose}>{ready ? (p.arabic ? 'تم' : 'Done') : (p.arabic ? 'بعدين' : 'Later')}</button>
        </>
      )}
      {step === 'key' && (
        <>
          <h2>{p.arabic ? "مفاتيح الذكاء الاصطناعي" : "Your AI keys"}</h2>
          <KeyStep link={link} onSave={p.onSave} arabic={p.arabic} />
        </>
      )}
      {step === 'gemma' && (
        <>
          <h2>{p.arabic ? "Gemma على الموبايل ده" : "Gemma on this phone"}</h2>
          <GemmaStep link={link} gemma={gemma} onSave={p.onSave} onDone={() => setStep('start')} arabic={p.arabic} />
        </>
      )}
      <style>{SETUP_CSS}</style>
    </div>
  );
}

/** Every AI service in its own section: its key, and a switch once it has one. A paid one asks before it goes on. */
export function KeyStep({ link, onSave, arabic = false }: { link: PhoneLink; onSave: (l: PhoneLink) => void; arabic?: boolean }) {
  const A = (en: string, arabicText: string) => (arabic ? arabicText : en);
  const [open, setOpen] = useState<Provider | null>(null);
  const [asking, setAsking] = useState<Paid | null>(null);
  const [key, setKey] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [paidBusy, setPaidBusy] = useState(false);
  const [paidNote, setPaidNote] = useState('');
  const pc = pcKeys();
  const show = (p: Provider | null) => (setOpen(p), setKey(''), setNote(''));

  const add = async (raw: string) => {
    const k = raw.trim();
    const owner = keyOwner(k);
    setKey(k);
    if (!owner) return setNote(A('That isn’t an AI key. Keys start like this: OpenRouter sk-or-, NVIDIA nvapi-, Google AQ. or AIza, Claude sk-ant-api, OpenAI sk-proj-.', 'ده مش مفتاح ذكاء اصطناعي. المفاتيح بتبدأ كده: OpenRouter sk-or-، NVIDIA nvapi-، Google AQ. أو AIza، Claude sk-ant-api، OpenAI sk-proj-.'));
    setBusy(true);
    setNote(A('Checking…', 'بيتأكد…'));
    const problem = await tryKey(link, owner, k);
    setBusy(false);
    if (problem) return setNote(problem);
    onSave({ ...link, [owner]: k });
    show(null);
    if (!FREE.includes(owner)) setAsking(owner as Paid);
  };
  const flip = (b: Provider | 'other', on: boolean) => {
    if (FREE.includes(b as Provider)) onSave({ ...link, off: on ? link.off.filter((x) => x !== b) : [...link.off, b as Provider] });
    else if (on) {
      setPaidNote('');
      setAsking(b as Paid);
    } else {
      forgetPaidPcKeys();
      onSave({ ...link, paid: '' });
    }
  };
  const enablePaid = async (b: Paid) => {
    setPaidNote('');
    const cur = pcKeys();
    const hasOwn = b === 'other' ? !!link.cloudKey : !!link[b];
    const hasCopied = b === 'other' ? !!cur.other : !!cur[b];
    if (!hasOwn && !hasCopied) {
      if (!link.address || !link.key) {
        return setPaidNote(A('Link your PC first to copy its key, or add one below.', 'اربط حاسوبك الأول عشان تنسخ مفتاحه، أو ضيف مفتاح تحت.'));
      }
      setPaidBusy(true);
      const ok = await copyPcKeys(link.address, link.key, true);
      setPaidBusy(false);
      const latest = pcKeys();
      const copied = ok && (b === 'other' ? !!latest.other : !!latest[b]);
      if (!copied) {
        return setPaidNote(A(`Connect to your PC first to copy its ${b === 'other' ? 'AI' : NAMES[b]} key, or add one below.`, `اتصل بحاسوبك الأول عشان تنسخ مفتاح ${b === 'other' ? 'الذكاء الاصطناعي' : NAMES[b]}، أو ضيف مفتاح تحت.`));
      }
    }
    onSave({ ...link, paid: b });
    setAsking(null);
  };

  return (
    <>
      <p>{A('Free ones take turns when one is busy. A paid one is used only while you switch it on, and it then answers first.', 'المجانيات بيتبادلوا لما واحد يبقى مشغول. المدفوع مش بيشتغل غير لما تفتحه، وساعتها بيرد الأول.')}</p>
      {BRAINS.map((b) => {
        const free = FREE.includes(b as Provider);
        const pcHasAvail = !free && !!pc.paid_available?.includes(b as Paid);
        const mine = b === 'other' ? link.cloudKey : link[b];
        const hasCopied = !!(mine || pc[b]);
        const has = hasCopied || pcHasAvail;
        if (b === 'other' && !has) return null; // added in Settings, AI and keys, "Another AI"
        const name = b === 'other' ? A('Another AI', 'ذكاء اصطناعي آخر') : NAMES[b];
        const on = hasCopied && (free ? !link.off.includes(b as Provider) : link.paid === b);
        const keySource = mine ? A('Key added', 'المفتاح متسجل') : pc[b] ? A('Key from your PC', 'مفتاح من حاسوبك') : A('Key on your PC', 'مفتاح على حاسوبك');
        return (
          <section key={b} className="pu-ai" aria-label={name}>
            <div>
              <button onClick={() => b !== 'other' && show(open === b ? null : b)} aria-expanded={open === b}>
                <b>{name}</b>
                <small>{free ? A('Free', 'مجاني') : A('Paid', 'مدفوع')} · {!has ? A('Add a key', 'ضيف مفتاح') : `${keySource}${arabic ? '، ' : ', '}${on ? A('on', 'شغال') : A('off', 'متوقف')}`}</small>
              </button>
              {has && <input type="checkbox" role="switch" checked={on} onChange={(e) => flip(b, e.target.checked)} aria-label={A(`Use ${name}`, `شغّل ${name}`)} />}
            </div>
            {asking === b && (
              <div className="pu-cost" role="alertdialog" aria-label={A(`Use ${name}?`, `تستخدم ${name}؟`)}>
                <p><b>{A('This will cost you money.', 'ده هيكلفك فلوس.')}</b> {A(`${name} is a paid API: every answer is charged to your account there. Make sure you have enough credits.`, `${name} خدمة مدفوعة: كل رد بيتحسب على حسابك هناك. اتأكد إن عندك رصيد كفاية.`)}</p>
                <button className="jv-reset jv-go" disabled={paidBusy} onClick={() => void enablePaid(b as Paid)}>
                  {paidBusy ? A('Copying key from PC…', 'بنسخ المفتاح من الحاسوب…') : A(`Yes, use ${name}`, `أيوه، شغّله ${name}`)}
                </button>
                <button className="jv-reset" disabled={paidBusy} onClick={() => (setAsking(null), setPaidNote(''))}>{A('Keep it off', 'سيبه مقفول')}</button>
                {paidNote && <p role="status">{paidNote}</p>}
              </div>
            )}
            {open === b && (
              <>
                <ol>
                  <li>
                    {A(`Open ${name} and sign in. ${SIGN_IN[b]}`, `افتح ${name} وسجّل الدخول. ${SIGN_IN_AR[b]}`)}
                    <button className="jv-reset jv-go" onClick={() => void openKeyPage(b).catch((e) => setNote(errorText(e)))}>{A(`Open ${name}`, `افتح ${name}`)}</button>
                  </li>
                  <li>{A('Tap', 'اضغط')} <b>{MAKE[b]}</b>{A(', give it any name, then copy the key.', '، ادي المفتاح أي اسم، وبعدين انسخ المفتاح.')}</li>
                  <li>
                    {A('Come back here and paste it.', 'ارجع هنا والصقه.')}
                    <button className="jv-reset jv-go" disabled={busy} onClick={() => void pasteKey().then(add).catch((e) => setNote(errorText(e)))}>{A('Paste my key', 'الصق المفتاح')}</button>
                  </li>
                </ol>
                <form onSubmit={(e) => (e.preventDefault(), void add(key))}>
                  <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder={A('Or type it here', 'أو اكتبه هنا')} aria-label={A('AI key', 'مفتاح الذكاء الاصطناعي')} autoComplete="off" />
                  {key && <button className="jv-reset" disabled={busy}>{A('Add', 'ضيف')}</button>}
                </form>
                <p role="status">{note || A('The key stays on this phone and goes only to that service.', 'المفتاح بيفضل على الهاتف ده وبيروح للخدمة دي بس.')}</p>
                {mine && <button className="jv-reset" onClick={() => (onSave({ ...link, [b]: '', paid: link.paid === b ? '' : link.paid }), show(null))}>{A('Remove this key', 'امسح المفتاح ده')}</button>}
              </>
            )}
          </section>
        );
      })}
    </>
  );
}

export function GemmaStep({ link, gemma, onSave, onDone, arabic = false }: { link: PhoneLink; gemma: GemmaState | null; onSave: (l: PhoneLink) => void; onDone?: () => void; arabic?: boolean }) {
  const A = (en: string, arabicText: string) => (arabic ? arabicText : en);
  const [note, setNote] = useState('');
  const [testing, setTesting] = useState(false);
  const s = gemma?.state ?? 'none';
  const pct = Math.min(100, Math.round((gemma?.done ?? 0) * 100));
  const get = () => (setNote(''), void gemmaGet().catch((e) => setNote(errorText(e))));
  // A model that is on the phone is not the same as a model that runs on this phone: this asks
  // it one small thing and says what happened, instead of leaving him to find out mid-request.
  const tryIt = async () => {
    setTesting(true);
    setNote(A('Loading it. The first time can take up to a minute.', 'بيحمّله. أول مرة ممكن ياخد لحد دقيقة.'));
    try {
      for await (const _ of answer({ name: 'Gemma' }, [{ role: 'user', content: 'قل: تمام' }], null, AbortSignal.timeout(180_000))) break;
      setNote(A('It answered. It works on this phone.', 'رد. شغال على الموبايل ده.'));
    } catch (e) {
      setNote(errorText(e));
    }
    setTesting(false);
  };
  return (
    <>
      <p>{A('Google’s free AI runs inside your phone. It answers and sees pictures without internet, and nothing you say leaves the phone. Cloud keys are smarter and easier on the battery.', 'ذكاء جوجل المجاني بيشتغل جوه هاتفك. بيرد ويشوف الصور من غير إنترنت، ومفيش حاجة بتقولها بتطلع من الهاتف. مفاتيح السحابة أذكى وأخف على البطارية.')}</p>
      {gemma?.lowMemory && s !== 'ready' && <p className="pu-warn">{A('This phone has less than 6 GB of memory, so Gemma may be very slow or close by itself. A free key works better here.', 'الهاتف ده ذاكرته أقل من ٦ جيجا، فـ Gemma ممكن يكون بطيء جدًا أو يقفل لوحده. المفتاح المجاني هيشتغل أحسن هنا.')}</p>}
      {(s === 'none' || s === 'failed') && (
        <>
          {s === 'failed' && !note && <p role="status">{A('The download didn’t finish. Try again.', 'التحميل مكملش. حاول تاني.')}</p>}
          <button className="jv-reset jv-go" onClick={get}>{A('Download (2.5 GB, on Wi‑Fi)', 'تحميل (٢٫٥ جيجا، على الواي فاي)')}</button>
        </>
      )}
      {(s === 'loading' || s === 'waiting' || s === 'checking') && (
        <>
          <progress max={100} value={s === 'checking' ? 100 : pct} aria-label={A('Gemma download', 'تحميل Gemma')} />
          <p role="status">
            {s === 'checking' ? A('Checking the download…', 'بيتحقق من التحميل…') : s === 'waiting' ? A(`Waiting for Wi‑Fi (${pct}%)`, `مستني الواي فاي (${pct}%)`) : A(`${pct}%. You can leave Atrees, it goes on.`, `${pct}%. تقدر تسيب عتريس، التحميل هيكمل.`)}
          </p>
        </>
      )}
      {s === 'ready' && (
        <>
          <p role="status">
            {gemma?.bytes
              ? A(`The model is on this phone: ${(gemma.bytes / 1e9).toFixed(1)} GB.`, `الموديل موجود على الموبايل: ${(gemma.bytes / 1e9).toFixed(1)} جيجا.`)
              : A('The model is on this phone.', 'الموديل موجود على الموبايل.')}
          </p>
          {gemma?.why && (
            <p className="pu-warn">
              {gemma.why === 'hash'
                ? A('The file did not match Google’s, so it cannot be loaded. Remove it and download it again.', 'الملف مش مطابق لملف جوجل، فمش هيتحمّل. امسحه ونزّله تاني.')
                : A(`It did not run the last time: ${gemma.why}`, `آخر مرة ماشتغلش: ${gemma.why}`)}
            </p>
          )}
          <button className="jv-reset" disabled={testing} onClick={() => void tryIt()}>
            {testing ? A('Trying it…', 'بيجربه…') : A('Try it now', 'جرّبه دلوقتي')}
          </button>
          <label className="pu-check">
            <input type="checkbox" checked={link.gemmaFirst} onChange={(e) => onSave({ ...link, gemmaFirst: e.target.checked })} />
            <span><b>{A('Always use Gemma first', 'خلّي Gemma الأول دايمًا')}</b><small>{A('Off: Gemma steps in when there is no internet or no key.', 'مقفول: Gemma بيشتغل لما مفيش إنترنت أو مفيش مفتاح.')}</small></span>
          </label>
          {onDone && <button className="jv-reset jv-go" onClick={onDone}>{arabic ? "تم" : "Done"}</button>}
        </>
      )}
      {s !== 'none' && s !== 'checking' && (
        <button className="jv-reset" onClick={() => void gemmaDelete()}>{s === 'ready' ? A('Remove it (frees 2.5 GB)', 'امسحه (هيوفر ٢٫٥ جيجا)') : A('Cancel', 'إلغاء')}</button>
      )}
      <p role="alert">{note}</p>
    </>
  );
}

export const SETUP_CSS = `
.pu{position:absolute;inset:0;z-index:11;display:flex;flex-direction:column;gap:16px;overflow-y:auto;padding:max(env(safe-area-inset-top),36px) 20px max(env(safe-area-inset-bottom),28px);background:#0d0404;color:var(--text);font:400 16px/1.45 "Geist Variable",sans-serif}
.pu>header{display:flex;justify-content:space-between;flex:none}
.pu h2{margin:0 0 -4px;font-size:32px;font-weight:300;line-height:1.15;letter-spacing:-.02em}
.pu p{margin:0;color:var(--muted)}.pu p:empty{display:none}.pu .pu-warn{color:#ffb4a0}
.pu-way{display:flex;align-items:center;gap:18px;flex:none;min-height:96px;padding:18px 20px;border:1px solid var(--edge);border-radius:28px;background:#1d0b0b;color:var(--text);text-align:left;font:inherit}
.pu-way:active{background:#2c1010}.pu-way svg{flex:none;color:var(--acc)}
.pu b{font-weight:500}.pu-way b{font-size:18px}.pu small{display:block;margin-top:2px;font-size:15px;line-height:1.4;color:var(--muted)}
.pu .jv-reset{flex:none;width:100%;min-height:52px;border:1px solid var(--edge);border-radius:26px;background:none;color:var(--text);font:500 16px "Geist Variable",sans-serif}
.pu .jv-go{border-color:var(--acc);background:color-mix(in srgb,var(--acc) 22%,transparent)}.pu .jv-reset:disabled{opacity:.5}
.pu-ai{flex:none;display:flex;flex-direction:column;gap:16px;padding:6px 20px;border:1px solid var(--edge);border-radius:28px;background:#1d0b0b}
.pu-ai>div:first-child{display:flex;align-items:center;gap:16px}.pu-ai>div:first-child>button{flex:1;min-height:60px;padding:0;border:0;background:none;color:var(--text);text-align:left;font:inherit}
.pu-ai>:last-child:not(:first-child){margin-bottom:14px}.pu-cost{display:flex;flex-direction:column;gap:12px}.pu-cost p{color:#ffb4a0}
.pu ol{margin:0;padding:0;list-style:none;counter-reset:s;display:flex;flex-direction:column;gap:18px}
.pu li{position:relative;padding-left:42px;counter-increment:s}
.pu li::before{content:counter(s);position:absolute;left:0;top:-3px;width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.1);text-align:center;font-size:15px;line-height:28px}
.pu li .jv-reset{margin-top:12px}
.pu form{display:flex;gap:10px}.pu form .jv-reset{width:auto;padding:0 22px}
.pu input[type=password]{flex:1;min-width:0;height:52px;padding:0 18px;border:1px solid var(--edge);border-radius:26px;background:#1d0b0b;color:var(--text);font:inherit}
.pu progress{width:100%;height:8px;accent-color:var(--acc)}
.pu-check{display:flex;gap:16px;align-items:center;min-height:56px}.pu-check input{flex:none;width:24px;height:24px;accent-color:var(--acc)}
`;
