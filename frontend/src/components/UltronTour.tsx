import { useEffect, useRef, useState } from 'react';
import { Check, Mic, Square } from 'lucide-react';
import { authHeaders } from '../lib/api';
import { pcIsArabic } from '../lib/pcLanguage';

/** First-run tour of the Ultron window; step VOICE records the owner's voiceprint. */
export const VOICE = 4;
const MAX_MS = 10000;

type Clip = { blob: Blob; secs: number };
type Voice = { lines: string[]; enrolled: boolean } | null;

// What Ultron can do, grouped, with something to say for each (matches its tools).
const SKILLS: Array<[string, string, string]> = [
  ['Everyday', 'Weather, web search, news, reminders, your Google Calendar, a morning brief', '“Ultron, remind me at 6 to call mom”'],
  ['Mail', 'Reads your unread Gmail and drafts replies; nothing is sent until you say yes', '“Ultron, any new email?”'],
  ['Your PC', 'Opens and closes apps and sites, finds and moves files, music and volume, brightness, lock, sleep, startup apps, clean temp files', '“Ultron, open Spotify and turn the volume up”'],
  ['Screen and browser', 'Reads what is on your screen, drives a browser (open, click, type, read pages)', '“Ultron, what is on my screen?”'],
  ['System', 'Live CPU, memory, graphics and app usage; a full system check scored in percent', '“Ultron, system check please”'],
  ['Memory', 'Remembers facts you tell it, recalls or forgets them', '“Ultron, remember I live in Pune”'],
  ['Itself', 'Runs its own regression tests, checks the health of your PC, and restarts itself', '“Ultron, run a self test”'],
  ['Security', 'Bug-bounty recon on programs you are authorized for, with findings and a report', '“Ultron, start a bug bounty on example.com”'],
  ['Your voice', 'Answers only your voice once it has learned it. Reset it any time in Settings', '“Ultron, learn my voice” · “forget my voice”'],
];

const SKILLS_AR: Array<[string, string, string]> = [
  ['كل يوم', 'الجو، البحث، الأخبار، التذكيرات، تقويم جوجل، وملخص الصبح', '«يا عتريس، فكرني الساعة ٦ أتصل بماما»'],
  ['الإيميل', 'بيقرا الإيميلات اللي متقرتش في جيميل وبيجهز الردود، ومفيش حاجة بتتبعت غير لما تقول أيوه', '«يا عتريس، فيه إيميل جديد؟»'],
  ['الكمبيوتر', 'بيفتح ويقفل البرامج والمواقع، بيلاقي وينقل الملفات، الصوت والسطوع، القفل، النوم، برامج البدء، وتنضيف الملفات المؤقتة', '«يا عتريس، افتح سبوتيفاي وعلي الصوت»'],
  ['الشاشة والمتصفح', 'بيقرا اللي على شاشتك، وبيشتغل على المتصفح (يفتح، يدوس، يكتب، يقرا الصفحات)', '«يا عتريس، إيه اللي على شاشتي؟»'],
  ['النظام', 'المعالج والذاكرة وكارت الشاشة استعمالهم لحظيًا، وفحص كامل للنظام بنسبة مئوية', '«يا عتريس، اعمل فحص للنظام»'],
  ['الذاكرة', 'بيفتكر الحقائق اللي بتقوله، ويفتكرها أو ينساها', '«يا عتريس، افتكر إني ساكن في طنطا»'],
  ['نفسه', 'بيشغّل اختباراته بنفسه، ويتأكد من حالة الكمبيوتر، ويعيد تشغيل نفسه', '«يا عتريس، اعمل اختبار ذاتي»'],
  ['الأمان', 'فحص للثغرات على برامج مصرح لك بيها، مع النتايج والتقرير', '«يا عتريس، ابدأ فحص على example.com»'],
  ['صوتك', 'بيرد على صوتك انت بس بعد ما يتعلمه، وتقدر تمسحه في أي وقت من الإعدادات', '«يا عتريس، اتعلم صوتي» · «انسى صوتي»'],
];

/** Asks the server for the voice state until it answers: the window can open before the
 *  server does (#219). Each failure is reported. Returns a function that stops asking. */
export function loadVoice(onOk: (v: NonNullable<Voice>) => void, onErr: (why: string) => void, retryMs = 2000) {
  let timer = 0;
  let gone = false;
  const load = () =>
    fetch('/v1/ultron/voice', { headers: authHeaders() })
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || `error ${r.status}`);
        return r.json();
      })
      .then((v) => !gone && onOk(v))
      .catch((e) => {
        if (gone) return;
        onErr((e as Error).message);
        timer = window.setTimeout(load, retryMs);
      });
  void load();
  return () => {
    gone = true;
    clearTimeout(timer);
  };
}

export function UltronTour({ start, onClose }: { start: number; onClose: () => void }) {
  const [step, setStep] = useState(start);
  const [voice, setVoice] = useState<Voice>(null);
  const [voiceErr, setVoiceErr] = useState('');
  useEffect(() => loadVoice((v) => (setVoice(v), setVoiceErr('')), setVoiceErr), []);
  const ar = pcIsArabic();
  const steps = ar
    ? ['أهلاً', 'الكلام', 'أعمل إيه', 'شاشتك', 'صوتك', 'خلاص']
    : ['Welcome', 'Talking', 'What I can do', 'Your screen', 'Your voice', 'Ready'];
  const last = step === steps.length - 1;
  // Skipping or finishing without a voiceprint still asks for one (it's what keeps
  // Ultron from obeying its own voice, videos and other people). "Later" on that step closes.
  const close = () => (voice && !voice.enrolled && step !== VOICE ? setStep(VOICE) : onClose());
  return (
    <div className="jv-scrim jv-tour-scrim">
      <section className="jv-panel jv-tour" role="dialog" aria-modal="true" aria-label={`Setup: ${steps[step]}`}>
        <div className="jv-tour-dots" aria-hidden>
          {steps.map((s, i) => <span key={s} className={i === step ? 'on' : i < step ? 'done' : ''} />)}
        </div>
        <small className="jv-tour-count">{ar ? `خطوة ${step + 1} من ${steps.length}` : `Step ${step + 1} of ${steps.length}`} · {steps[step]}</small>
        {step === 0 && (
          <>
            <h2>{ar ? 'أنا عتريس' : "I'm Ultron"}</h2>
            <p>{ar
              ? 'مساعدك على الكمبيوتر ده. برد على أسئلتك، بشغّل الكمبيوتر، بقرا إيميلاتك، بظبط تذكيرات، وبتابع حالة الجهاز، وكله بالصوت.'
              : 'Your assistant on this PC. I answer questions, run your PC, read your mail, set reminders and check on your system, all by voice.'}</p>
            <p>{ar
              ? 'الإعداد السريع ده هيفرّجك على كل حاجة ويتعلم صوتك، عشان آخد أوامر منك انت بس. بياخد دقيقة تقريبًا.'
              : 'This quick setup shows you around and learns your voice, so I only take orders from you. It takes about a minute.'}</p>
          </>
        )}
        {step === 1 && (
          <>
            <h2>{ar ? 'إزاي تكلمني' : 'Talking to me'}</h2>
            <ul>
              {ar ? (
                <>
                  <li>ابدأ بـ <b>«يا عتريس»</b> وبعدين اسأل. ودقيقة بعد ما أرد، كمل كلامك عادي.</li>
                  <li>دوس <kbd>Space</kbd>، أو دوس على الكورة، أو شغّل <b>من غير إيدين</b> عشان أسمع من غير ما تدوس زرار.</li>
                  <li>اتكلم وأنا بتكلم، أو قول <b>«بس»</b>، عشان أسكت.</li>
                  <li>بتحب تكتب؟ استخدم الصندوق اللي تحت.</li>
                  <li>أي حاجة بتبعت أو بتمسح أو بتدفع أو بتنشر بتستنى <b>«أيوه»</b> منك.</li>
                </>
              ) : (
                <>
                  <li>Start with <b>“Ultron”</b>, then ask. For a minute after I answer, just keep talking.</li>
                  <li>Press <kbd>Space</kbd>, click the orb, or toggle <b>Hands-free</b> to listen without pressing a button.</li>
                  <li>Talk over me, or say <b>“stop”</b>, to cut me off.</li>
                  <li>Prefer typing? Use the box at the bottom.</li>
                  <li>Anything that sends, deletes, pays or posts waits for your <b>“yes”</b>.</li>
                </>
              )}
            </ul>
          </>
        )}
        {step === 2 && (
          <>
            <h2>{ar ? 'أقدر أعمل إيه' : 'What I can do'}</h2>
            <dl className="jv-skills">
              {(ar ? SKILLS_AR : SKILLS).map(([name, what, ex]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{what}<small>{ex}</small></dd>
                </div>
              ))}
            </dl>
          </>
        )}
        {step === 3 && (
          <>
            <h2>{ar ? 'شاشتك' : 'Your screen'}</h2>
            <ul>
              {ar ? (
                <>
                  <li><b>شمال:</b> كل الكلام اللي بينا.</li>
                  <li><b>يمين:</b> الجهاز (المعالج، الذاكرة، كارت الشاشة، سرعة المخ)، دلوقتي (أنا بعمل إيه)، والاختبار الذاتي.</li>
                  <li>دوس على عنوان أي كارت عشان تطويه.</li>
                  <li><b>فوق على اليمين:</b> كل اللي عملته، والإعدادات. من الإعدادات تقدر تمسح صوتك وتشغّل الجولة دي تاني.</li>
                </>
              ) : (
                <>
                  <li><b>Left:</b> the transcript of what we said.</li>
                  <li><b>Right:</b> System (CPU, memory, graphics, brain speed), Now (what I'm doing) and Self test.</li>
                  <li>Click a card's title to fold it away.</li>
                  <li><b>Top right:</b> everything I did, and Settings. Settings can reset your voice and replay this tour.</li>
                </>
              )}
            </ul>
          </>
        )}
        {step === VOICE && <VoiceSetup voice={voice} setVoice={setVoice} loadErr={voiceErr} />}
        {last && (
          <>
            <h2>{ar ? 'كل حاجة جاهزة' : "You're set"}</h2>
            <p>{ar ? 'جرّب تقول:' : 'Try saying:'}</p>
            <ul>
              {ar ? (
                <>
                  <li>«يا عتريس، الجو عامل إيه؟»</li>
                  <li>«يا عتريس، اعمل فحص للنظام»</li>
                  <li>«يا عتريس، فكرني بعد عشر دقايق أتمدد»</li>
                </>
              ) : (
                <>
                  <li>“Ultron, what's the weather?”</li>
                  <li>“Ultron, system check please.”</li>
                  <li>“Ultron, remind me in ten minutes to stretch.”</li>
                </>
              )}
            </ul>
            <p>{ar
              ? <>دوس <kbd>Space</kbd> أو شغّل <b>من غير إيدين</b> تحت الكورة عشان أبدأ أسمع.</>
              : <>Press <kbd>Space</kbd> or turn on <b>Hands-free</b> below the orb to start listening.</>}</p>
          </>
        )}
        <footer className="jv-tour-foot">
          {!last && <button className="jv-reset" onClick={step === VOICE ? onClose : close}>{step === VOICE ? (ar ? 'بعدين' : 'Later') : (ar ? 'عدّي الإعداد' : 'Skip setup')}</button>}
          <span />
          {step > 0 && <button className="jv-reset" onClick={() => setStep(step - 1)}>{ar ? 'رجوع' : 'Back'}</button>}
          <button className="jv-reset jv-go" onClick={() => (last ? close() : setStep(step + 1))} autoFocus>
            {last ? (ar ? 'خلاص' : 'Finish') : (ar ? 'التالي' : 'Next')}
          </button>
        </footer>
      </section>
    </div>
  );
}

/** The read-aloud lines and a record button each. While the server has not answered
 *  yet, say so: three bare "…" boxes read as broken setup (issue #219). */
export function VoiceLines({
  lines, loadErr, clips, rec, secs, onRecord,
}: {
  lines: string[]; loadErr: string; clips: (Clip | null)[]; rec: number | null;
  secs: number; onRecord: (i: number) => void;
}) {
  const ar = pcIsArabic();
  if (!lines.length) {
    return (
      <p className="jv-voice-wait" role="status">
        {loadErr
          ? (ar
            ? `لسه مش قادر أوصل للسيرفر (${loadErr})، فالجمَل مش موجودة. بحاول كل ثانيتين.`
            : `I can't reach my server yet (${loadErr}), so the sentences aren't here. Trying again every 2 seconds.`)
          : (ar ? 'بجيب الجمل اللي هتقراها…' : 'Fetching the sentences to read…')}
      </p>
    );
  }
  const next = clips.findIndex((c) => !c);
  return (
    <ol className="jv-voice">
      {lines.map((line, i) => (
        <li key={i} className={rec === i ? 'rec' : clips[i] ? 'ok' : i === next ? 'next' : ''}>
          <span className="jv-voice-line">“{line}”</span>
          <button
            className="jv-icon"
            onClick={() => onRecord(i)}
            disabled={rec !== null && rec !== i}
            aria-label={rec === i
              ? (ar ? 'وقّف التسجيل' : 'Stop recording')
              : clips[i] ? (ar ? 'سجّل تاني' : 'Record again') : (ar ? 'سجّل' : 'Record')}
          >
            {rec === i ? <Square size={16} /> : clips[i] ? <Check size={16} /> : <Mic size={16} />}
          </button>
          {rec === i && <small className="jv-voice-rec">{ar ? `● بتسجل ${secs.toFixed(1)} ثانية · دوس عشان توقف` : `● Recording ${secs.toFixed(1)} s · click to stop`}</small>}
        </li>
      ))}
    </ol>
  );
}

function VoiceSetup({ voice, setVoice, loadErr }: { voice: Voice; setVoice: (v: Voice) => void; loadErr: string }) {
  const ar = pcIsArabic();
  const lines = voice?.lines ?? [];
  const enrolled = !!voice?.enrolled;
  const setEnrolled = (e: boolean) => setVoice({ lines, enrolled: e });
  const [clips, setClips] = useState<(Clip | null)[]>([null, null, null]);
  const [rec, setRec] = useState<number | null>(null); // line being recorded
  const [secs, setSecs] = useState(0);
  const [status, setStatus] = useState('');
  const recRef = useRef<{ r: MediaRecorder; stream: MediaStream; t0: number; timer: number } | null>(null);

  useEffect(() => () => recRef.current?.stream.getTracks().forEach((t) => t.stop()), []);

  const stop = () => recRef.current?.r.state === 'recording' && recRef.current.r.stop();

  const record = async (i: number) => {
    if (rec !== null) return stop();
    setStatus('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const r = new MediaRecorder(stream);
      const parts: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && parts.push(e.data);
      const t0 = performance.now();
      r.onstop = () => {
        clearInterval(recRef.current?.timer);
        stream.getTracks().forEach((t) => t.stop());
        const s = (performance.now() - t0) / 1000;
        recRef.current = null;
        setRec(null);
        if (s < 1.5) return setStatus(ar
          ? 'ده كان قصير أوي. دوس سجّل، اقرا الجملة كلها، وبعدين وقّف.'
          : 'That was too short. Press record, read the whole sentence, then stop.');
        setClips((c) => c.map((x, j) => (j === i ? { blob: new Blob(parts, { type: r.mimeType }), secs: s } : x)));
      };
      r.start();
      const timer = window.setInterval(() => {
        const ms = performance.now() - t0;
        setSecs(ms / 1000);
        if (ms > MAX_MS) r.stop();
      }, 100);
      recRef.current = { r, stream, t0, timer };
      setSecs(0);
      setRec(i);
    } catch (e) {
      setStatus(ar ? `المايك مش شغال: ${(e as Error).message}` : `Microphone unavailable: ${(e as Error).message}`);
    }
  };

  const save = async () => {
    const form = new FormData();
    clips.forEach((c, i) => c && form.append(`clip${i}`, c.blob, `clip${i}.webm`));
    setStatus(ar ? 'بتعلم صوتك…' : 'Learning your voice…');
    try {
      const r = await fetch('/v1/ultron/voice', { method: 'POST', headers: authHeaders(), body: form });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.detail || `error ${r.status}`);
      setEnrolled(true);
      setClips([null, null, null]);
      setStatus(ar ? 'خلص. من دلوقتي هاخد أوامر من صوتك انت بس.' : 'Done. From now on I only take orders from your voice.');
    } catch (e) {
      setStatus(ar ? `مقدرتش أحفظه: ${(e as Error).message}` : `Couldn't save it: ${(e as Error).message}`);
    }
  };

  const forget = async () => {
    await fetch('/v1/ultron/voice', { method: 'DELETE', headers: authHeaders() }).catch(() => undefined);
    setEnrolled(false);
    setStatus(ar ? 'نسيته. هرد على أي صوت لحد ما تسجل تاني.' : 'Forgotten. I answer any voice until you record again.');
  };

  const next = clips.findIndex((c) => !c);
  return (
    <>
      <h2>{ar ? 'صوتك' : 'Your voice'}</h2>
      <p>
        {enrolled
          ? (ar ? 'أنا عارف صوتك خلاص. سجّل تاني عشان تغيّره.' : 'I already know your voice. Record again to replace it.')
          : (ar
            ? 'اقرا كل جملة بصوتك العادي. بستخدمهم عشان أفرّق بينك وبين صوتي والفيديوهات والناس التانية.'
            : 'Read each sentence out loud in your normal voice. I use them to tell you apart from my own voice, videos and other people.')}
      </p>
      <VoiceLines
        lines={lines}
        loadErr={loadErr}
        clips={clips}
        rec={rec}
        secs={secs}
        onRecord={(i) => void record(i)}
      />
      <div className="jv-voice-actions">
        <button
          className="jv-reset jv-go"
          onClick={() => void save()}
          disabled={!lines.length || next !== -1 || rec !== null}
        >
          {ar ? 'احفظه كصوتي' : 'Save as my voice'}
        </button>
        {enrolled && <button className="jv-reset" onClick={() => void forget()}>{ar ? 'امسح صوتي' : 'Reset my voice'}</button>}
      </div>
      <p className="jv-voice-status" role="status">
        {status}
      </p>
    </>
  );
}
