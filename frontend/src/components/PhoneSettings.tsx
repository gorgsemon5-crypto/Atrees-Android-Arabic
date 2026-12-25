import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowLeft, AudioLines, ChevronRight, CircleDot, CircleHelp, ExternalLink, Heart, KeyRound, MessageSquareText, Monitor, Palette, Terminal, Globe, ShieldCheck, SquareTerminal, type LucideIcon } from 'lucide-react';
import { cloudNames, errorText, openKeyPage } from '../lib/brain';
import type { PhoneLink } from '../lib/phone';
import { NOTES, type Notes } from '../lib/releaseNotes';
import type { License } from '../lib/license';
import type { Settings } from '../pages/UltronPage';
import { OtherAi, PhoneLinkSettings } from './PhoneLink';
import { GemmaStep, KeyStep, SETUP_CSS, useGemma } from './PhoneSetup';
import { UpdateRow, type UpdateState } from './PhoneUpdate';
import { askOrb, hideOrb, orbStatus, orbWanted, showOrb, wantOrb, type OrbStatus } from '../lib/orb';
import { ALLOW_LINE, STORAGE_LINE, TEST_LINE, openTermux, openTermuxSettings, runInTermux, termuxStatus, type TermuxStatus } from '../lib/termux';
import { checkSite, mySite, setMySite, type SiteReport } from '../lib/sitecheck';
import { TOOLS, addTarget, removeTarget, runTool, securityList, type LogEntry } from '../lib/security';
import { clearPending, installLine, installPackages, isDestructive, logRun, pendingCommand, readLog, readOutput, runCommand } from '../lib/runner';

/**
 * Settings on the phone, laid out like Android's own: a short menu with the current value under
 * each name, every topic on its own page, and "About and help" last. The PC keeps its drawer.
 */
export type SettingsPage = 'menu' | 'ai' | 'gemma' | 'other' | 'pc' | 'voice' | 'talk' | 'look' | 'orb' | 'termux' | 'site' | 'security' | 'runner' | 'support' | 'about' | 'help' | 'notes';
const PARENT: Partial<Record<SettingsPage, SettingsPage>> = { gemma: 'ai', other: 'ai', help: 'about', notes: 'about' };
/** Where "back" goes; null closes Settings. */
export const pageBefore = (page: SettingsPage): SettingsPage | null => (page === 'menu' ? null : PARENT[page] ?? 'menu');

const TITLES: Record<SettingsPage, string> = {
  menu: 'Settings',
  ai: 'AI and keys',
  gemma: 'Gemma on this phone',
  other: 'Another AI',
  pc: 'Your PC',
  voice: 'Voice and language',
  talk: 'Conversation',
  look: 'Look and theme',
  orb: 'The floating orb',
  termux: 'Termux: real work on the phone',
  site: 'My site',
  security: 'Security tools',
  runner: 'The terminal',
  support: 'Support Atrees',
  about: 'About and help',
  help: 'What you can say',
  notes: 'What’s new',
};
const TITLES_AR: Record<SettingsPage, string> = {
  menu: 'الإعدادات',
  ai: 'الذكاء الاصطناعي والمفاتيح',
  gemma: 'Gemma على الموبايل ده',
  other: 'ذكاء اصطناعي آخر',
  pc: 'حاسوبك',
  voice: 'الصوت واللغة',
  talk: 'طريقة الكلام',
  look: 'الشكل والألوان',
  orb: 'الكورة العائمة',
  termux: 'Termux: شغل حقيقي على الموبايل',
  site: 'موقعي',
  security: 'أدوات الأمان',
  runner: 'الطرفية',
  support: 'ادعم عتريس',
  about: 'عن التطبيق والمساعدة',
  help: 'تقدر تقول إيه',
  notes: 'الجديد في النسخة',
};
const LANGS: Record<Settings['lang'], string> = {
  'en-IN': 'English (India)',
  'en-GB': 'English (UK)',
  'en-US': 'English (US)',
  'hi-IN': 'Hindi',
  'pt-BR': 'Português (Brasil)',
  'ar-EG': 'العربية (مصر)',
};
type LookId = Settings['orb'] | 'humanoid';
const LOOKS_AR: [LookId, string, string][] = [
  ['neural', 'الكورة العصبية', 'الكورة الحمرا اللي بتتفاعل مع كل حاجة. بتاعة عتريس'],
  ['classic', 'الكورة الشبكية', 'شبكة مضيئة. أخف على الهواتف القديمة'],
  ['humanoid', 'الهيومانويد', 'الهولوغرام، على الشاشة كلها'],
];
const LOOKS: [LookId, string, string][] = [
  ['neural', 'Neural orb', 'The red orb that reacts to everything. Atrees’ own'],
  ['classic', 'Web orb', 'A glowing web. Lighter, for older phones'],
  ['humanoid', 'Humanoid', 'The hologram, full screen'],
];
const lookOf = (s: Settings): LookId => (s.look === 'humanoid' ? 'humanoid' : s.orb);
const HELP_AR: [title: string, text: string, say?: string][] = [
  ['كلّمه', 'المس الكورة واتكلم، أو اكتب تحت.', 'الجو عامل إيه في طنطا؟'],
  ['أوامر سريعة', 'المنبه والمؤقت والمزيكا والصوت والمكالمات وفتح التطبيقات بتشتغل فورًا من غير مفتاح ذكاء اصطناعي.', 'حط مؤقت ١٠ دقايق'],
  ['وريه حاجة', 'اضغط الكاميرا، وجّهها على منيو أو نبات أو صفحة، واسأل.', 'ترجم ده'],
  ['خليه يستخدم تطبيقاتك', 'اضغط علامة التصويب وقول المهمة. بايلوت بيسأل قبل ما ينشر أو يبعت أو يشتري أو يحذف، وزرار الإيقاف بينهيه.', 'افتح الحاسبة واحسب ٥ زائد ٤'],
  ['الذاكرة', 'بيحفظ اللي بتقوله على الهاتف ده.', 'افتكر إني بركن في الدور الثالث'],
  ['غيّر الشكل', 'اضغط الشكل اللي فوق، أو قوله.', 'وضع الهيومانويد'],
  ['مع حاسوبك', 'لما يبقى متربط، الأوامر بتروح للحاسوب. ضيف «على هاتفي» عشان تتنفذ هنا.', 'حط منبه ٧ على هاتفي'],
];
const HELP: [title: string, text: string, say?: string][] = [
  ['Talk to it', 'Tap the orb and speak, or type below.', 'What’s the weather in Pune?'],
  ['Quick commands', 'Alarms, timers, music, volume, calls and opening apps work at once, without an AI key.', 'Set a timer for 10 minutes'],
  ['Show it something', 'Tap the camera, point it at a menu, a plant or a page, and ask.', 'Translate this'],
  ['Let it use your apps', 'Tap the crosshair and say the task. Pilot asks before it posts, sends, buys or deletes, and STOP ends it.', 'Open the calculator and work out 5 plus 4'],
  ['Memory', 'It keeps what you tell it on this phone.', 'Remember that I park on level 3'],
  ['Change the look', 'Tap the figure at the top, or say it.', 'Humanoid mode'],
  ['With your PC', 'When it’s linked, your PC gets the commands. Add “on my phone” to do them here.', 'Set an alarm for 7 on my phone'],
];

type Props = {
  page: SettingsPage;
  onPage: (p: SettingsPage | null) => void;
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  onReset: () => void;
  onLook: (look: Settings['look'], orb: Settings['orb']) => void;
  accents: Record<Settings['accent'], { label: string; c: string }>;
  pcVoices: readonly (readonly [id: string, name: string])[];
  phoneVoices: SpeechSynthesisVoice[];
  link: PhoneLink;
  linked: boolean; // the PC answers right now
  onLink: (l: PhoneLink) => void;
  onSave: (l: PhoneLink) => void;
  onScan: () => void;
  onForget: () => void;
  adhd: boolean | null; // null: kept on the PC, which isn't there
  onAdhd: (on: boolean) => void;
  supporter: License | null;
  onKey: (key: string) => Promise<boolean>;
  onSupport: () => void;
  updates: UpdateState;
  arabic?: boolean; // the phone is set to Arabic: every label on this screen follows
};

export function PhoneSettings(p: Props) {
  const { page, onPage: go, settings: s, update, link } = p;
  const ar = p.arabic === true;
  const L = (en: string, arabic: string) => (ar ? arabic : en);
  const gemma = useGemma();
  const title = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLElement>(null);
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
    title.current?.focus({ preventScroll: true }); // a screen reader says where you are
  }, [page]);

  const clouds = cloudNames(link);
  const version = p.updates.mine.split('-')[0];
  const found = p.updates.update?.version;
  const male = s.kokoroVoice[1] === 'm';
  const voiceName = !p.linked || s.engine !== 'browser' ? (male ? L('Male', 'صوت راجل') : L('Female', 'صوت ست')) : L('Phone voice', 'صوت الهاتف');

  return (
    <aside ref={body} className="jv-drawer ps" role="dialog" aria-modal="true" aria-labelledby="ps-title" dir={ar ? 'rtl' : 'ltr'}>
      <style>{SETUP_CSS + CSS}</style>
      <header className="ps-head">
        <button className="ph-ico" onClick={() => go(pageBefore(page))} aria-label={page === 'menu' ? 'Close settings' : 'Back'}><ArrowLeft size={24} /></button>
        <h2 id="ps-title" ref={title} tabIndex={-1}>{(ar ? TITLES_AR : TITLES)[page]}</h2>
      </header>
      <div className="ps-page" key={page}>
        {page === 'menu' && (
          <>
            <Card>
              <Row icon={KeyRound} name={L('AI and keys', 'الذكاء الاصطناعي والمفاتيح')} now={clouds.join(', ') || (gemma?.state === 'ready' ? L('Gemma on this phone', 'Gemma على الهاتف') : L('Add a free key', 'ضيف مفتاح مجاني'))} onClick={() => go('ai')} />
              <Row icon={Monitor} name={L('Your PC', 'حاسوبك')} now={link.standalone ? L('Not used', 'مش مستخدم') : p.linked ? L('Linked', 'متربط') : link.address && link.key ? L('Not answering', 'مش بيرد') : L('Not linked yet', 'لسه مش متربط')} onClick={() => go('pc')} />
            </Card>
            <Card>
              <Row icon={AudioLines} name={L('Voice and language', 'الصوت واللغة')} now={`${voiceName}, ${LANGS[s.lang]}`} onClick={() => go('voice')} />
              <Row icon={MessageSquareText} name={L('Conversation', 'طريقة الكلام')} now={ar ? `${s.replyStyle === 'short' ? 'ردود قصيرة' : 'ردود مفصلة'}${s.callMe ? `، بيناديك ${s.callMe}` : ''}` : `${s.replyStyle === 'short' ? 'Short' : 'Detailed'} replies${s.callMe ? `, calls you ${s.callMe}` : ''}`} onClick={() => go('talk')} />
              <Row icon={Palette} name={L('Look and theme', 'الشكل والألوان')} now={`${LOOKS.find(([l]) => l === lookOf(s))?.[1]}, ${s.accent === 'ultron' ? 'Atrees red' : p.accents[s.accent].label}`} onClick={() => go('look')} />
              <Row icon={CircleDot} name={L('The floating orb', 'الكورة العائمة')} now={orbWanted() ? L('Over your other apps', 'فوق تطبيقاتك') : L('Off', 'مقفولة')} onClick={() => go('orb')} />
              <Row icon={Terminal} name={L('Termux', 'Termux')} now={L('Real work on the phone', 'شغل حقيقي على الموبايل')} onClick={() => go('termux')} />
              <Row icon={Globe} name={L('My site', 'موقعي')} now={mySite() || L('Add the address', 'ضيف العنوان')} onClick={() => go('site')} />
              <Row icon={ShieldCheck} name={L('Security tools', 'أدوات الأمان')} now={L('Only the domains you add as yours', 'بس الدومينات اللي تضيفها كملكك')} onClick={() => go('security')} />
              <Row icon={SquareTerminal} name={L('The terminal', 'الطرفية')} now={L('Type any command and read what came back', 'اكتب أي أمر واقرا اللي رجع')} onClick={() => go('runner')} />
            </Card>
            <Card>
              <Row icon={Heart} name={L('Support Atrees', 'ادعم عتريس')} now={p.supporter ? L(`Thank you, ${p.supporter.who}`, `شكرًا يا ${p.supporter.who}`) : L('Atrees is free. Help keep it going', 'عتريس مجاني. ساعدنا يكمل')} onClick={() => go('support')} />
              <Row icon={CircleHelp} name={L('About and help', 'عن التطبيق والمساعدة')} now={found ? L(`Version ${found} is ready for you`, `النسخة ${found} جاهزة`) : L(`Version ${version}`, `النسخة ${version}`)} dot={!!found} onClick={() => go('about')} />
            </Card>
          </>
        )}

        {page === 'ai' && (
          <>
            <div className="pu ps-pu"><KeyStep link={link} onSave={p.onSave} arabic={ar} /></div>
            <Card>
              <Row name="Gemma on this phone" now={gemma?.state === 'ready' ? 'Ready, works without internet' : 'Private and free, no key. 2.5 GB'} onClick={() => go('gemma')} />
              <Row name="Another AI" now={link.cloudKey ? 'Key added' : 'Any service with an OpenAI-style address'} onClick={() => go('other')} />
            </Card>
          </>
        )}
        {page === 'gemma' && <div className="pu ps-pu"><GemmaStep link={link} gemma={gemma} onSave={p.onSave} arabic={ar} /></div>}
        {page === 'other' && <OtherAi link={link} onChange={p.onLink} onSave={p.onSave} arabic={ar} />}

        {page === 'pc' && (
          <>
            <PhoneLinkSettings link={link} linked={p.linked} onChange={p.onLink} onSave={p.onSave} onScan={p.onScan} onForget={p.onForget} arabic={ar} />
            {p.linked && (
              <label>
                {L('Your PC answers with', 'حاسوبك بيرد بـ')}
                <select value={s.model} onChange={(e) => update({ model: e.target.value as Settings['model'] })}>
                  <option value="ultron-free">{L('Cloud first (fast, free)', 'السحابة الأول (سريع ومجاني)')}</option>
                  <option value="qwen3.5:2b">{L('Its own AI only (private, slower)', 'ذكاؤه هو بس (خصوصية أكتر، أبطأ)')}</option>
                </select>
              </label>
            )}
          </>
        )}

        {page === 'voice' && (
          <>
            <label>
              {L('Language you speak', 'اللغة اللي بتتكلمها')}
              <select value={s.lang} onChange={(e) => update({ lang: e.target.value as Settings['lang'] })}>
                {(Object.keys(LANGS) as Settings['lang'][]).map((l) => <option key={l} value={l}>{LANGS[l]}</option>)}
              </select>
            </label>
            {p.linked && (
              <label>
                {L('Voice engine', 'محرك الصوت')}
                <select value={s.engine} onChange={(e) => update({ engine: e.target.value as Settings['engine'] })}>
                  <option value="ultron">{L('Atrees voice (deep, metallic)', 'صوت عتريس (غليظ ومعدني)')}</option>
                  <option value="browser">{L('Phone voice (instant)', 'صوت الهاتف (فوري)')}</option>
                  <option value="kokoro">{L('Kokoro (your PC, about 3 s per sentence)', 'كوكورو (على حاسوبك، حوالي ٣ ثواني للجملة)')}</option>
                </select>
              </label>
            )}
            {!p.linked ? (
              <Pick name={L('Voice', 'الصوت')} now={male ? 'bm_george' : 'bf_emma'} from={[['bm_george', L('Male', 'راجل')], ['bf_emma', L('Female', 'ست')]]} onPick={(v) => update({ kokoroVoice: v })} />
            ) : s.engine === 'browser' ? (
              <label>
                {L('Voice', 'الصوت')}
                <select value={s.browserVoice} onChange={(e) => update({ browserVoice: e.target.value })}>
                  <option value="">{L('Auto (best British voice)', 'تلقائي (أحسن صوت)')}</option>
                  {p.phoneVoices.filter((v) => (s.lang === 'ar-EG' ? /^ar/i.test(v.lang) : /^en/i.test(v.lang))).map((v) => <option key={v.name} value={v.name}>{v.name} · {v.lang}</option>)}
                </select>
              </label>
            ) : (
              <label>
                {L('Voice', 'الصوت')}
                <select value={s.kokoroVoice} onChange={(e) => update({ kokoroVoice: e.target.value })}>
                  {p.pcVoices.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
            )}
            <label>
              <span>{L('Speaking speed', 'سرعة الكلام')} <output>{s.rate.toFixed(2)}×</output></span>
              <input type="range" min="0.7" max="1.5" step="0.05" value={s.rate} onChange={(e) => update({ rate: Number(e.target.value) })} />
            </label>
            <Card>
              <Switch name={s.lang === 'ar-EG' ? 'قل «عتريس» لبدء الاستماع' : 'Say “Atrees” to start'} now={s.lang === 'ar-EG' ? 'لا تحتاج لتكرار الاسم خلال 30 ثانية' : 'Follow-ups within 30 seconds don’t need it'} on={s.wakeWord} onFlip={(on) => update({ wakeWord: on })} />
            </Card>
          </>
        )}

        {page === 'talk' && (
          <>
            <Pick name={L('Replies', 'الردود')} now={s.replyStyle} from={[['short', L('Short', 'قصيرة')], ['detailed', L('Detailed', 'مفصلة')]]} onPick={(v) => update({ replyStyle: v })} />
            <label>
              {L('Atrees calls you', 'عتريس بيناديك')}
              <input value={s.callMe} onChange={(e) => update({ callMe: e.target.value })} placeholder={L('sir', 'يا باشا')} />
            </label>
            <label>
              {L('Who made it, when someone asks', 'مين عمله، لو حد سأل')}
              <input value={s.creator} onChange={(e) => update({ creator: e.target.value })} placeholder={L('Your name', 'اسمك')} />
              <small>{L('Stays on this phone.', 'بيفضل على الهاتف ده.')}</small>
            </label>
            {p.adhd !== null && (
              <Card>
                <Switch name={L('ADHD mode', 'وضع التركيز')} now={L('Short answers, the next step first, one step at a time. Kept on your PC', 'ردود قصيرة، الخطوة الجاية الأول، خطوة خطوة. محفوظ على حاسوبك')} on={p.adhd} onFlip={p.onAdhd} />
              </Card>
            )}
          </>
        )}

        {page === 'look' && (
          <>
            <fieldset>
              <legend>{L('Your default look', 'الشكل الافتراضي')}</legend>
              <Card>
                {(ar ? LOOKS_AR : LOOKS).map(([l, name, about]) => (
                  <label key={l} className="ps-row">
                    <span><b>{name}</b><small>{about}</small></span>
                    <input type="radio" name="look" checked={lookOf(s) === l} onChange={() => p.onLook(l === 'humanoid' ? 'humanoid' : 'orb', l === 'humanoid' ? s.orb : l)} />
                  </label>
                ))}
              </Card>
            </fieldset>
            <p className="jv-hint">{ar
              ? 'أتريس بيفتح بالشكل ده. قول «وضع الإنسان الآلي» أو «وضع الكورة»، أو دوس على الشكل اللي فوق، عشان تغيّره دلوقتي.'
              : 'Atrees opens with this one. Say “humanoid mode” or “orb mode”, or tap the figure at the top, to change it for now.'}</p>
            <fieldset>
              <legend>{ar ? 'اللون' : 'Colour'} <output>{s.accent === 'ultron' ? (ar ? 'أحمر أتريس' : 'Atrees red') : p.accents[s.accent].label}</output></legend>
              <div className="jv-swatches">
                {(Object.keys(p.accents) as Settings['accent'][]).map((k) => (
                  <button key={k} className={s.accent === k ? 'on' : ''} style={{ '--sw': p.accents[k].c } as CSSProperties} onClick={() => update({ accent: k })} aria-label={p.accents[k].label} aria-pressed={s.accent === k} />
                ))}
              </div>
            </fieldset>
          </>
        )}

        {page === 'orb' && <OrbSettings arabic={ar} />}
        {page === 'termux' && <TermuxSetup arabic={ar} />}
        {page === 'site' && <SiteCheck arabic={ar} />}
        {page === 'security' && <SecurityTools arabic={ar} />}
        {page === 'runner' && <Runner arabic={ar} />}
        {page === 'support' && <Support supporter={p.supporter} onKey={p.onKey} onSupport={p.onSupport} arabic={ar} />}

        {page === 'about' && (
          <>
            <UpdateRow s={p.updates} arabic={ar} />
            <Card>
              <div className="ps-text">
                <b>{L('Made by Youssef Hossam Ezzeldin', 'من تطوير يوسف حسام عزالدين')}</b>
                <p>{L('The Arabic edition of Atrees, built for Egyptian phones', 'النسخة العربية من عتريس، معمولة للموبايلات المصرية')}</p>
              </div>
            </Card>
            <Card>
              <Row name={L('What’s new', 'الجديد في النسخة')} now={L('What changed in each version', 'اللي اتغير في كل نسخة')} onClick={() => go('notes')} />
              <Row name={L('What you can say', 'تقدر تقول إيه')} now={L('Examples for everything Atrees does', 'أمثلة لكل حاجة عتريس بيعملها')} onClick={() => go('help')} />
            </Card>
            <Links from={[['problem', L('Report a problem', 'بلّغ عن مشكلة'), L('Opens GitHub. Never post your AI keys', 'بيفتح GitHub. متكتبش مفاتيحك هناك أبدًا')], ['privacy', L('Privacy', 'الخصوصية'), L('What leaves your phone, and where it goes', 'إيه اللي بيطلع من هاتفك ويروح فين')], ['star', L('Source code', 'الكود المصدري'), L('Open source, by Youssef Hossam Ezzeldin', 'مفتوح المصدر، من يوسف حسام عزالدين')], ['credits', L('Credits', 'الاعتمادات'), L('The projects Pilot builds on', 'المشاريع اللي بنى عليها Pilot')]]} />
            <Reset onReset={p.onReset} arabic={ar} />
          </>
        )}
        {page === 'help' && (
          <Card>
            {(ar ? HELP_AR : HELP).map(([name, text, say]) => (
              <div key={name} className="ps-text">
                <b>{name}</b>
                <p>{text}</p>
                {say && <q>{say}</q>}
              </div>
            ))}
          </Card>
        )}
        {page === 'notes' && (
          <>
            {NOTES.map((n) => (
              <section key={n.version} aria-labelledby={`v${n.version}`}>
                <h3 id={`v${n.version}`}>{L('Version', 'الإصدار')} {n.version}{n.version === version && <small>{L('You have this one', 'ده اللي عندك')}</small>}</h3>
                <Card><Changes notes={n} arabic={ar} /></Card>
              </section>
            ))}
            <Links from={[['releases', L('All versions', 'كل الإصدارات'), L('On GitHub', 'على GitHub')]]} />
          </>
        )}
      </div>
    </aside>
  );
}

/** Once after an update: what the new version brings. */
export function WhatsNew({ notes, onClose, arabic = false }: { notes: Notes; onClose: () => void; arabic?: boolean }) {
  return (
    <div className="ph-scrim up-over" onClick={onClose}>
      <style>{CSS}</style>
      <section className="ph-sheet ps-new" role="dialog" aria-modal="true" aria-labelledby="ps-new" onClick={(e) => e.stopPropagation()}>
        <h2 id="ps-new">{arabic ? `الجديد في ${notes.version}` : `What’s new in ${notes.version}`}</h2>
        <div className="ps-scroll" tabIndex={0} role="group" aria-label="Changes"><Changes notes={notes} arabic={arabic} /></div>
        <button className="ph-start" autoFocus onClick={onClose}>{arabic ? 'تمام' : 'Got it'}</button>
      </section>
    </div>
  );
}

const Changes = ({ notes, arabic = false }: { notes: Notes; arabic?: boolean }) =>
  (arabic && notes.itemsAr ? notes.itemsAr : notes.items).map(([name, text]) => <div key={name} className="ps-text"><b>{name}</b><p>{text}</p></div>);
const Card = ({ children }: { children: ReactNode }) => <div className="ps-card">{children}</div>;

function Row({ icon: Icon, name, now, dot, out, onClick }: { icon?: LucideIcon; name: string; now: string; dot?: boolean; out?: boolean; onClick: () => void }) {
  return (
    <button className="ps-row" onClick={onClick}>
      {Icon && <Icon size={24} strokeWidth={1.75} aria-hidden />}
      <span><b>{name}</b><small className={dot ? 'on' : ''}>{now}</small></span>
      {out ? <ExternalLink size={18} aria-hidden /> : <ChevronRight size={20} aria-hidden />}
    </button>
  );
}

function Switch({ name, now, on, onFlip }: { name: string; now: string; on: boolean; onFlip: (on: boolean) => void }) {
  return (
    <label className="ps-row">
      <span><b>{name}</b><small>{now}</small></span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onFlip(e.target.checked)} />
    </label>
  );
}

/** One of two: both are in sight, one tap. */
function Pick<T extends string>({ name, now, from, onPick }: { name: string; now: T; from: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div className="ps-pick">
      <span>{name}</span>
      <div className="ph-tabs pl-mode" role="group" aria-label={name}>
        {from.map(([v, label]) => <button key={v} aria-pressed={now === v} onClick={() => onPick(v)}>{label}</button>)}
      </div>
    </div>
  );
}

function Links({ from }: { from: [page: Parameters<typeof openKeyPage>[0], name: string, now: string][] }) {
  const [note, setNote] = useState('');
  return (
    <>
      <Card>
        {from.map(([page, name, now]) => <Row key={page} out name={name} now={now} onClick={() => (setNote(''), void openKeyPage(page).catch((e) => setNote(errorText(e))))} />)}
      </Card>
      {note && <p className="jv-hint" role="alert">{note}</p>}
    </>
  );
}

function Reset({ onReset, arabic = false }: { onReset: () => void; arabic?: boolean }) {
  const L = (en: string, arabicText: string) => (arabic ? arabicText : en);
  const [step, setStep] = useState<'' | 'ask' | 'done'>('');
  if (step !== 'ask')
    return (
      <>
        <button className="jv-reset" onClick={() => setStep('ask')}>{L('Reset settings', 'رجّع الإعدادات')}</button>
        {step && <p className="jv-hint" role="status">{L('Done. Everything is back to how it came.', 'تم. كل حاجة رجعت زي الأول.')}</p>}
      </>
    );
  return (
    <div className="ps-ask" role="alertdialog" aria-label={L('Reset settings?', 'ترجّع الإعدادات؟')}>
      <p>{L('Voice, language, conversation, look and colour go back to how they came. Your AI keys, PC link and memory stay.', 'الصوت واللغة وطريقة الكلام والشكل والألوان هيرجعوا زي الأول. مفاتيح الذكاء الاصطناعي وربط الحاسوب والذاكرة هيفضلوا.')}</p>
      <button className="jv-reset jv-go" onClick={() => (onReset(), setStep('done'))}>{L('Yes, reset', 'أيوه، رجّعها')}</button>
      <button className="jv-reset" autoFocus onClick={() => setStep('')}>{L('Cancel', 'إلغاء')}</button>
    </div>
  );
}

function Support({ supporter, arabic = false }: { supporter: Props['supporter']; onKey: Props['onKey']; onSupport: () => void; arabic?: boolean }) {
  const L = (en: string, arabicText: string) => (arabic ? arabicText : en);
  return (
    <>
      <p className="jv-hint">{L('Atrees is free, and there is nothing to buy: no subscription, no supporter key, no ads. If it helps you, a star on GitHub is the whole ask.', 'عتريس مجاني، ومفيش حاجة تتشترى: لا اشتراك ولا مفتاح داعم ولا إعلانات. لو عجبك، نجمة على GitHub هي كل المطلوب.')}</p>
      <button className="jv-reset jv-go" onClick={() => void openKeyPage('star')}>⭐ {L('Star on GitHub', 'نجمة على GitHub')}</button>
      {supporter ? (
        <p className="jv-hint">{L(`Thank you, ${supporter.who}.`, `شكرًا يا ${supporter.who}.`)}</p>
      ) : null}
    </>
  );
}

const CSS = `
/* Arabic reads right to left: the back arrow points the other way. */
[dir='rtl'] .ps-head .ph-ico svg{transform:scaleX(-1)}
.jv-phone .jv-drawer.ps{position:fixed;inset:0;z-index:10;display:block;color-scheme:dark;padding-top:0;animation:ps-in .22s cubic-bezier(.2,.8,.2,1)}
.ps-head{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:8px;max-width:640px;margin:0 auto;padding:max(env(safe-area-inset-top),36px) 0 14px;background:#0d0404}
.ps-head .ph-ico{flex:none;margin-left:-10px}
.jv-phone .ps-head h2{flex:1;min-width:0;line-height:1.15;outline:none;overflow-wrap:anywhere}
.ps-page{display:flex;flex-direction:column;gap:22px;max-width:640px;margin:0 auto;padding-top:6px;animation:ps-in .22s cubic-bezier(.2,.8,.2,1)}
@keyframes ps-in{from{opacity:0;transform:translateX(24px)}}
.ps-card{overflow:hidden;border:1px solid var(--edge);border-radius:24px;background:#1d0b0b}
.ps-card>*+*{border-top:1px solid var(--edge)}
.jv-phone .jv-drawer .ps-row{display:flex;flex-direction:row;align-items:center;gap:18px;width:100%;min-height:72px;padding:12px 18px;border-width:0;background:none;color:var(--text);text-align:left;font:400 16px/1.35 "Geist Variable",sans-serif}
.ps-card>.ps-row+.ps-row{border-top:1px solid var(--edge)!important}
.ps-row:active{background:rgba(255,255,255,.07)}
.ps-row:focus-visible{outline-offset:-3px}
.ps-row>svg{flex:none;color:var(--muted)}.ps-row>svg:first-child{color:color-mix(in srgb,var(--acc) 62%,#fff)}
.ps-row span{flex:1;min-width:0}.ps b,.ps-new b{font-weight:500}.ps-row b{display:block;font-size:17px}
.ps small{display:block;margin-top:2px;font-size:14px;line-height:1.4;color:var(--muted);overflow-wrap:anywhere}
.ps small.on{color:var(--text)}.ps small.on::before{content:"";display:inline-block;width:8px;height:8px;margin-right:8px;border-radius:50%;background:var(--acc)}
.ps legend output{float:none;margin-left:10px;font-size:15px;font-weight:400;color:var(--muted)}
.ps-pick{display:flex;flex-direction:column;gap:8px;font-size:15px;color:var(--muted)}
.ps-pick .ph-tabs button,.ps .pl-mode button{min-width:0;padding-inline:8px;overflow-wrap:anywhere}
.ps input[type=radio]{flex:none;width:24px;height:24px;margin:0;accent-color:var(--acc)}
.ps-text{padding:16px 18px;font-size:16px;line-height:1.45}.ps-text b{font-size:17px}
.ps-text p{margin:4px 0 0;color:var(--muted);text-wrap:pretty}.ps-text q{display:block;margin-top:8px;color:var(--text)}
.ps h3{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 12px;margin:0 0 10px;font:500 18px/1.3 "Geist Variable",sans-serif;color:var(--text)}
.ps h3 small{margin:0}
.ps form,.ps-ask{display:flex;flex-direction:column;gap:14px}.ps-ask p{margin:0;font-size:16px;line-height:1.45;color:var(--text)}
.ps .jv-hint{margin:0}.ps .jv-reset{flex:none}
.jv-phone .jv-drawer .pu.ps-pu{position:static;padding:0;overflow:visible;background:none}
.jv-phone .ps-new{height:auto;max-height:86dvh;padding:28px 0 max(env(safe-area-inset-bottom),20px)}
.ps-new h2{margin:0;padding:0 24px 8px;font:400 26px/1.2 "Geist Variable",sans-serif;letter-spacing:-.02em}
.ps-scroll{flex:1;min-height:0;overflow-y:auto;padding:0 6px;margin-bottom:14px}.ps-scroll>*+*{border-top:1px solid var(--edge)}
.ps-new .ph-start{flex:none}
/* narrow phones, big text: the colours wrap */
.jv-phone .ps .jv-swatches{flex-wrap:wrap;justify-content:flex-start;gap:12px}
@media (prefers-reduced-motion:reduce){.jv-phone .jv-drawer.ps,.ps-page{animation:none}}
`;

/** The orb that stays over other apps: off until he turns it on, and Android owns the switch. */
function OrbSettings({ arabic }: { arabic: boolean }) {
  const L = (en: string, arabicText: string) => (arabic ? arabicText : en);
  const [on, setOn] = useState(orbWanted());
  const [status, setStatus] = useState<OrbStatus | null>(null);
  useEffect(() => {
    void orbStatus().then(setStatus);
  }, [on]);
  const ask = async () => {
    const ok = await askOrb();
    setStatus(await orbStatus());
    if (ok) {
      wantOrb(true);
      setOn(true);
      await showOrb();
    }
  };
  const flip = async (want: boolean) => {
    if (!want) {
      wantOrb(false);
      setOn(false);
      await hideOrb();
      return;
    }
    if (!status?.canDraw) {
      await ask();
      return;
    }
    wantOrb(true);
    setOn(true);
    await showOrb();
  };
  return (
    <>
      <Card>
        <label className="ps-row">
          <span>
            <b>{L('Show the orb over other apps', 'ورّي الكورة فوق التطبيقات')}</b>
            <small>{L('A small red orb stays on your screen while you use other apps. Tap it to open Atrees, hold it to close it.', 'كورة صغيرة حمرا تفضل على الشاشة وانت في أي تطبيق. دوس عليها تفتح عتريس، وامسكها شوية تقفلها.')}</small>
          </span>
          <input type="checkbox" checked={on && !!status?.canDraw} onChange={(e) => void flip(e.target.checked)} />
        </label>
      </Card>
      {!status?.canDraw && (
        <Card>
          <Row name={L('Allow it over other apps', 'اسمحلها تظهر فوق التطبيقات')} now={L('Android owns this switch. Tap to open it', 'أندرويد هو اللي بيمسك المفتاح ده. دوس تفتحه')} onClick={() => void ask()} />
        </Card>
      )}
      <p className="jv-hint">{L(
        'It only moves when you talk to it. It does not listen in the background, and it hides itself after a few quiet minutes.',
        'الكورة بتتحرك بس لما تكلمها. مش بتسمع في الخلفية، وبتختفي لوحدها بعد كام دقيقة هادية.',
      )}</p>
    </>
  );
}

/** Termux, step by step in his own dialect: install it, allow Atrees, try one command. */
function TermuxSetup({ arabic }: { arabic: boolean }) {
  const L = (en: string, arabicText: string) => (arabic ? arabicText : en);
  const [status, setStatus] = useState<TermuxStatus | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    void termuxStatus().then(setStatus);
  }, []);
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNote(L('Copied. Paste it in Termux.', 'اتنقل. الصقه في Termux.'));
    } catch {
      setNote(L('Copy did not work. Select the line yourself.', 'النقل مش شغال. حدد السطر بإيدك.'));
    }
  };
  return (
    <>
      <Card>
        <Row name={L('Termux is installed', 'Termux متثبت')} now={status?.installed ? L('Yes', 'أيوه') : L('Not yet. It is free on F-Droid', 'لسه. مجاني على F-Droid')} onClick={() => void openTermux()} />
        <Fact name={L('Atrees is allowed to hand it commands', 'عتريس مسموح له يبعتله أوامر')} now={status?.allowed ? L('Allowed', 'مسموح') : L('One line inside Termux', 'سطر واحد جوه Termux')} />
      </Card>
      <Card>
        <div className="ps-row">
          <span>
            <b>{L('1. Open Termux and paste this line', '١. افتح Termux والصق السطر ده')}</b>
            <small>{L('It lets Termux accept a command from Atrees. Termux asks nothing else of you.', 'بيخلي Termux يقبل أمر من عتريس. مش بيطلب منك حاجة تانية.')}</small>
          </span>
        </div>
        <div className="ps-row">
          <code style={{ direction: 'ltr', wordBreak: 'break-all', fontSize: 12 }}>{ALLOW_LINE}</code>
          <button className="ph-ico" onClick={() => void copy(ALLOW_LINE)} aria-label={L('Copy the line', 'انقل السطر')}>⧉</button>
        </div>
        <div className="ps-row">
          <span>
            <b>{L('2. Let it share a folder', '٢. خليه يشارك فولدر')}</b>
            <small>{L('Termux asks Android for access to storage. This is how Atrees reads back what your command printed.', 'Termux بيطلب من أندرويد حق الوصول للتخزين. ده اللي بيخلي عتريس يقرا اللي أمرك طبعه.')}</small>
          </span>
          <button className="ph-ico" onClick={() => void copy(STORAGE_LINE)} aria-label={L('Copy the line', 'انقل السطر')}>⧉</button>
        </div>
        <div className="ps-row">
          <code style={{ direction: 'ltr', wordBreak: 'break-all', fontSize: 12 }}>{STORAGE_LINE}</code>
          <button className="ph-ico" onClick={() => void openTermuxSettings()} aria-label={L('Open Termux settings', 'افتح إعدادات Termux')}>⚙</button>
        </div>
        <div className="ps-row">
          <span>
            <b>{L('3. Come back and try it', '٣. ارجع وجرّب')}</b>
            <small>{L('One command that proves the bridge works. It writes a small file in Termux and reads it back.', 'أمر واحد يثبت إن الطريق شغال. بيكتب ملف صغير في Termux ويقراه.')}</small>
            <small>{L('If it says the bridge is not allowed, tap the settings button above and turn on All Files access for Termux.', 'لو قال إن الطريق مش مسموح، دوس زرار الإعدادات اللي فوق وفعّل «كل الملفات» لـ Termux.')}</small>
          </span>
          <button className="ph-go" onClick={async () => {
            const ok = await runInTermux('/data/data/com.termux/files/usr/bin/bash', ['-c', TEST_LINE]);
            setNote(ok ? L('Sent to Termux. Look in Termux for the answer.', 'اتبعت لـ Termux. بص في Termux على الرد.') : L('Termux did not take it. Check the line above.', 'Termux مارضيش. راجع السطر اللي فوق.'));
            setStatus(await termuxStatus());
          }}>{L('Try', 'جرّب')}</button>
        </div>
      </Card>
      {note && <p className="jv-hint">{note}</p>}
      <p className="jv-hint">{L(
        'Without root this is the limit: Atrees asks Termux, Termux runs the command. Everything you install inside Termux is what Atrees can then use.',
        'من غير روت ده آخر حدودنا: عتريس بيطلب من Termux، وTermux بينفّذ. اللي بتثبته جوه Termux هو اللي عتريس يقدر يستخدمه بعد كده.',
      )}</p>
    </>
  );
}

/** «افحص موقعي»: the address, and what a visitor's phone meets there. */
function SiteCheck({ arabic }: { arabic: boolean }) {
  const L = (en: string, arabicText: string) => (arabic ? arabicText : en);
  const [url, setUrl] = useState(mySite());
  const [report, setReport] = useState<SiteReport | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!url.trim() || busy) return;
    setBusy(true);
    setMySite(url);
    setReport(await checkSite(url));
    setBusy(false);
  };
  return (
    <>
      <Card>
        <label className="ps-row">
          <span><b>{L('Your site', 'موقعك')}</b><small>{L('The address, like example.com', 'العنوان، زي example.com')}</small></span>
          <input type="url" dir="ltr" value={url} placeholder="example.com" onChange={(e) => setUrl(e.target.value)} onBlur={() => setMySite(url)} />
        </label>
      </Card>
      <Card>
        <Row name={L('Check it now', 'افحصه دلوقتي')} now={busy ? L('Checking…', 'بيفحص…') : L('The way a visitor on a phone sees it', 'زي ما الزائر على الموبايل بيشوفه')} onClick={() => void run()} />
      </Card>
      {report && (
        <Card>
          {!report.ok ? (
            <Fact name={L('It did not open', 'مارضيش يفتح')} now={L('Check the address, or that the site is up', 'راجع العنوان، أو إن الموقع شغال')} />
          ) : (
            (report.findings ?? []).map((f) => (
              <Fact key={f.kind} name={f.ok ? L('Fine', 'مظبوط') : L('Needs work', 'محتاج شغل')} now={f.text} />
            ))
          )}
        </Card>
      )}
      <p className="jv-hint">{L(
        'Only the address you type is read, and only its own pages. Nothing is stored and no key is needed.',
        'بس العنوان اللي بتكتبه هو اللي بيتقرا، وصفحاته هو بس. مفيش حاجة بتتخزن ومفيش مفتاح مطلوب.',
      )}</p>
    </>
  );
}

/** A row that reports, and is not a button: nothing happens when he taps it. */
function Fact({ name, now }: { name: string; now: string }) {
  return (
    <div className="ps-row">
      <span><b>{name}</b><small>{now}</small></span>
    </div>
  );
}

/**
 * The offensive tools, hard-scoped to domains he declares his own. The gate is in the app, not
 * on this screen: nothing runs against a host that is not on his list, and every run is logged.
 */
function SecurityTools({ arabic }: { arabic: boolean }) {
  const L = (en: string, arabicText: string) => (arabic ? arabicText : en);
  const [host, setHost] = useState('');
  const [owned, setOwned] = useState(false);
  const [targets, setTargets] = useState<string[]>([]);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [picked, setPicked] = useState('');
  const [note, setNote] = useState('');
  const refresh = async () => {
    const r = await securityList();
    setTargets(r.targets);
    setLog(r.log);
    setPicked((p) => p || r.targets[0] || '');
  };
  useEffect(() => {
    void refresh();
  }, []);
  const add = async () => {
    const ok = await addTarget(host, owned);
    setNote(ok ? L('Added. It is on your list now.', 'اتضاف. بقى في لستتك.') : L('Add the domain and tick that it is yours.', 'اكتب الدومين وعلّم إنه ملكك.'));
    if (ok) setHost('');
    setOwned(false);
    await refresh();
  };
  return (
    <>
      <Card>
        <label className="ps-row">
          <span><b>{L('A domain that is yours', 'دومين ملكك')}</b><small>{L('example.com - the domain only, no path', 'example.com - الدومين بس، من غير مسار')}</small></span>
          <input type="text" dir="ltr" value={host} placeholder="example.com" onChange={(e) => setHost(e.target.value)} />
        </label>
        <label className="ps-row">
          <span><b>{L('It is my domain and I am responsible for it', 'الدومين ده ملكي وأنا مسؤول عنه')}</b><small>{L('Without this the tools refuse to touch it', 'من غير ده الأدوات مش هتلمسه')}</small></span>
          <input type="checkbox" checked={owned} onChange={(e) => setOwned(e.target.checked)} />
        </label>
        <Row name={L('Add it', 'ضيفه')} now={L('Nothing runs before you add a domain', 'مفيش حاجة بتشتغل قبل ما تضيف دومين')} onClick={() => void add()} />
      </Card>
      {note && <p className="jv-hint">{note}</p>}
      {targets.length > 0 && (
        <Card>
          {targets.map((t) => (
            <label key={t} className="ps-row">
              <span><b dir="ltr">{t}</b><small>{L('On your list', 'في لستتك')}</small></span>
              <input type="radio" name="target" checked={picked === t} onChange={() => setPicked(t)} />
              <button className="ph-ico" aria-label={L('Remove', 'شيل')} onClick={() => void removeTarget(t).then(refresh)}>×</button>
            </label>
          ))}
        </Card>
      )}
      {picked && (
        <Card>
          {TOOLS.map((t) => (
            <Row
              key={t.id}
              name={t.name}
              now={`${t.what} · ${t.needs}`}
              onClick={async () => {
                const r = await runTool(t.id, picked);
                setNote(r.sent ? L('Sent to Termux. The output is in ~/atrees-security.log', 'اتبعت لـ Termux. النتيجة في ~/atrees-security.log') : L('It did not run. Is Termux allowed to take commands?', 'مشتغلتش. Termux مسموح له ياخد أوامر؟'));
                await refresh();
              }}
            />
          ))}
        </Card>
      )}
      {log.length > 0 && (
        <Card>
          {log.slice(-8).reverse().map((e) => (
            <Fact key={`${e.at}-${e.tool}`} name={`${e.tool} · ${e.host}`} now={new Date(e.at).toLocaleString(arabic ? 'ar-EG' : 'en-GB')} />
          ))}
        </Card>
      )}
      <p className="jv-hint">{L(
        'These tools run from Termux on the phone and only against the domains on this list. Nothing here points anywhere else, and the list is what the app checks before any command is built.',
        'الأدوات دي بتشتغل من Termux على الموبايل، وبس على الدومينات اللي في اللستة دي. مفيش حاجة هنا بتتوجه لمكان تاني، واللستة هي اللي التطبيق بيتأكد منها قبل ما يبني أي أمر.',
      )}</p>
    </>
  );
}

/** The terminal: his command, run as typed, with the real output and exit code. */
function Runner({ arabic }: { arabic: boolean }) {
  const L = (en: string, arabicText: string) => (arabic ? arabicText : en);
  const [cmd, setCmd] = useState('');
  const [out, setOut] = useState('');
  const [exit, setExit] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState('');
  const [log, setLog] = useState(() => readLog());
  const [heard, setHeard] = useState(() => pendingCommand());
  const [confirm, setConfirm] = useState(false);
  const monitor = /aircrack|airmon|airodump|aireplay|wireshark|tcpdump.*mon/i.test(cmd);
  const run = async (text = cmd) => {
    if (!text.trim() || busy) return;
    setBusy(true);
    setOut('');
    setExit(null);
    setMissing('');
    const sent = await runCommand(text);
    if (!sent) {
      setBusy(false);
      setOut(L('Termux did not take it. Is it installed and allowed to receive commands?', 'Termux مارضيش. متثبت ومسموح له ياخد أوامر؟'));
      return;
    }
    // Read until the command says it finished, or a minute passes.
    const started = Date.now();
    let waited = false;
    for (;;) {
      await new Promise((r) => setTimeout(r, 800));
      const o = await readOutput();
      if (o.text) setOut(o.text);
      // Nothing after eight seconds usually means Termux cannot write where we read.
      if (!o.text && !waited && Date.now() - started > 8000) {
        waited = true;
        setOut(L('Nothing has come back yet. If this stays empty, Termux still needs step two of its setup (termux-setup-storage and All Files access).', 'لسه مفيش حاجة رجعت. لو فضل فاضي، يبقى Termux محتاج الخطوة التانية من إعداده (termux-setup-storage وصلاحية كل الملفات).'));
      }
      if (o.done) {
        setExit(o.exit ?? null);
        logRun({ command: text, at: Date.now(), exit: o.exit });
        const m = /([a-z0-9][a-z0-9+._-]*): (command )?not found/i.exec(o.text);
        if (m) setMissing(m[1]);
        break;
      }
      if (Date.now() - started > 60000) break;
    }
    setLog(readLog());
    setBusy(false);
  };
  return (
    <>
      <Card>
        <label className="ps-row">
          <span><b>{L('The command', 'الأمر')}</b><small>{L('Exactly as you would type it in Termux', 'زي ما كنت هتكتبه في Termux بالظبط')}</small></span>
        </label>
        <textarea
          dir="ltr"
          value={cmd}
          rows={3}
          placeholder="nmap -Pn -T4 -sV example.com"
          onChange={(e) => setCmd(e.target.value)}
          style={{ width: '100%', fontFamily: 'monospace', fontSize: 13 }}
        />
        {confirm ? (
          <Row name={L('This one can destroy something - tap to confirm', 'الأمر ده ممكن يمسح حاجة - دوس تأكيد')} now={cmd} onClick={() => { setConfirm(false); void run(); }} />
        ) : (
          <Row name={busy ? L('Running…', 'بيشتغل…') : L('Run it', 'شغّله')} now={L('It runs once, as typed. Nothing else follows it.', 'بيشتغل مرة واحدة زي ما كتبته. مفيش حاجة بتتبعها.')} onClick={() => { if (isDestructive(cmd)) setConfirm(true); else void run(); }} />
        )}
      </Card>
      {heard && (
        <Card>
          <Fact name={L('Heard by voice, not run yet', 'اتسمع بالصوت، ولسه مشتغلش')} now={heard} />
          <Row name={L('Run what was heard', 'نفّذ اللي اتسمع')} now={L('One tap. Nothing runs before it.', 'دوسة واحدة. مفيش حاجة بتشتغل قبلها.')} onClick={() => { setHeard(''); clearPending(); void run(heard); }} />
          <Row name={L('No, forget it', 'لأ، بلاش')} now={L('Clears the heard command', 'بيمسح الأمر اللي اتسمع')} onClick={() => { setHeard(''); clearPending(); }} />
        </Card>
      )}
      {monitor && (
        <p className="jv-hint">{L(
          'Monitor mode does not work on an Android phone without root: the Wi-Fi chip cannot be switched into it, so aircrack and handshake capture will see no network. The tool will say so itself - the output below is its real answer.',
          'وضع المراقبة مش بيشتغل على موبايل أندرويد من غير روت: شيب الواي فاي مش بيقبل التحويل ليه، فأيركراك وسحب الهاندشيك مش هيشوفوا شبكة. الأداة نفسها هتقولك كده - اللي تحت ده ردها الحقيقي.',
        )}</p>
      )}
      {out && (
        <Card>
          <Fact name={L('Output', 'النتيجة')} now={exit === null ? L('no exit code yet', 'لسه مفيش كود خروج') : L(`exit code ${exit}`, `كود الخروج ${exit}`)} />
          <pre dir="ltr" style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 260, overflow: 'auto', margin: 0 }}>{out}</pre>
        </Card>
      )}
      {missing && (
        <Card>
          <Fact name={L(`${missing} is not installed`, `${missing} مش متثبت`)} now={installLine(missing)} />
          <Row name={L('Install it now', 'ثبّته دلوقتي')} now={L('Only when you tap this', 'بس لما تدوس هنا')} onClick={async () => {
            const pkg = installLine(missing).replace('pkg install -y ', '');
            await installPackages([pkg]);
            setMissing('');
          }} />
        </Card>
      )}
      {log.length > 0 && (
        <Card>
          {log.slice(-6).reverse().map((e) => (
            <Fact key={`${e.at}-${e.command}`} name={e.command.slice(0, 60)} now={e.exit === undefined ? new Date(e.at).toLocaleString(arabic ? 'ar-EG' : 'en-GB') : `exit ${e.exit}`} />
          ))}
        </Card>
      )}
      <p className="jv-hint">{L(
        'Everything runs in Termux, on this phone. The app writes nothing of its own into your command: it runs it as typed, keeps the output, and stops.',
        'كل حاجة بتشتغل في Termux، على الموبايل ده. التطبيق مش بيحط حاجة من عنده في أمرك: بينفّذه زي ما كتبته، ويحفظ النتيجة، ويقف.',
      )}</p>
    </>
  );
}
