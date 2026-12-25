import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router';
import {
  Sparkles,
  Terminal,
  Globe,
  Monitor,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Cpu,
  CheckCircle2,
  MessageSquare,
  ArrowRight,
} from 'lucide-react';
import { isTauri, checkHealth } from '../lib/api';
import { pcIsArabic } from '../lib/pcLanguage';

// No installers yet: the README's steps are the way in (#226).
const INSTALL_URL = 'https://github.com/gorgsemon5-crypto/Atrees-Android-Arabic#get-it';

type DeployContext = 'hosted' | 'desktop' | 'selfhosted';

function detectContext(): DeployContext {
  if (isTauri()) return 'desktop';
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') {
    return 'selfhosted';
  }
  return 'hosted';
}

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="relative group rounded-lg px-4 py-3 text-sm font-mono overflow-x-auto"
      style={{ background: 'var(--color-bg-tertiary)', color: 'var(--color-text)' }}
    >
      <pre className="whitespace-pre-wrap break-all">{code}</pre>
      <button
        onClick={handleCopy}
        className="absolute top-2 right-2 p-1.5 rounded-md opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
        style={{ background: 'var(--color-bg-secondary)', color: 'var(--color-text-tertiary)' }}
        title="Copy"
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  children,
  defaultOpen = false,
}: {
  icon: typeof Terminal;
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const Chevron = open ? ChevronDown : ChevronRight;

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{ border: '1px solid var(--color-border)' }}
    >
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-3 w-full px-5 py-4 text-left cursor-pointer transition-colors"
        style={{ background: open ? 'var(--color-bg-secondary)' : 'var(--color-surface)' }}
        onMouseEnter={(e) => {
          if (!open) e.currentTarget.style.background = 'var(--color-bg-secondary)';
        }}
        onMouseLeave={(e) => {
          if (!open) e.currentTarget.style.background = 'var(--color-surface)';
        }}
      >
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: 'var(--color-accent-subtle)', color: 'var(--color-accent)' }}
        >
          <Icon size={16} />
        </div>
        <span className="text-sm font-medium flex-1" style={{ color: 'var(--color-text)' }}>
          {title}
        </span>
        <Chevron size={16} style={{ color: 'var(--color-text-tertiary)' }} />
      </button>
      {open && (
        <div className="px-5 pb-5 pt-3 flex flex-col gap-3" style={{ background: 'var(--color-surface)' }}>
          {children}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hosted view: visitor on a deployed website
// ---------------------------------------------------------------------------
function HostedView() {
  const ar = pcIsArabic();
  const L = (en: string, arabic: string) => (ar ? arabic : en);
  const navigate = useNavigate();
  const [healthy, setHealthy] = useState<boolean | null>(null);

  useEffect(() => {
    checkHealth().then(setHealthy);
  }, []);

  return (
    <div className="text-center mb-14">
      <div
        className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
        style={{ background: 'var(--color-accent-subtle)', color: 'var(--color-accent)' }}
      >
        <Sparkles size={32} />
      </div>
      <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--color-text)' }}>
        Ultron
      </h1>
      <p
        className="text-sm mb-6 leading-relaxed max-w-md mx-auto"
        style={{ color: 'var(--color-text-secondary)' }}
      >
        {L('Private AI that runs on your hardware. Chat, tools, agents, and energy profiling — no cloud required.',
           'ذكاء اصطناعي بيشتغل على جهازك انت. محادثة وأدوات ووكلاء ومتابعة للطاقة، من غير أي سحابة.')}
      </p>

      {healthy === true && (
        <div className="flex flex-col items-center gap-4">
          <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--color-accent)' }}>
            <CheckCircle2 size={16} />
            <span>{L('Server is running', 'السيرفر شغال')}</span>
          </div>
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl text-sm font-medium transition-opacity cursor-pointer"
            style={{ background: 'var(--color-accent)', color: 'var(--color-on-accent)' }}
            onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.9')}
            onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
          >
            <MessageSquare size={18} />
            {L('Start Chatting', 'ابدأ الكلام')}
            <ArrowRight size={16} />
          </button>
        </div>
      )}

      {healthy === false && (
        <div
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm"
          style={{ background: 'color-mix(in srgb, var(--color-error) 10%, transparent)', color: 'var(--color-error)' }}
        >
          {L('Server is not responding. The backend may be starting up.', 'السيرفر مش بيرد. ممكن يكون لسه بيقوم.')}
        </div>
      )}

      {healthy === null && (
        <div className="text-sm" style={{ color: 'var(--color-text-tertiary)' }}>
          {L('Checking server...', 'بنفحص السيرفر...')}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Desktop view: running in the Tauri app
// ---------------------------------------------------------------------------
function DesktopView() {
  const navigate = useNavigate();
  const ar = pcIsArabic();
  const L = (en: string, arabic: string) => (ar ? arabic : en);

  return (
    <>
      <div className="text-center mb-14">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
          style={{ background: 'var(--color-accent-subtle)', color: 'var(--color-accent)' }}
        >
          <Sparkles size={32} />
        </div>
        <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--color-text)' }}>
          Ultron Desktop
        </h1>
        <p
          className="text-sm mb-4 leading-relaxed max-w-md mx-auto"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {L('Your local AI is ready. Everything runs on your device — no data leaves your machine.',
             'الذكاء الاصطناعي المحلي جاهز. كل حاجة بتشتغل على جهازك، ومفيش أي بيانات بتطلع منه.')}
        </p>
        <span
          className="inline-block text-[11px] font-mono px-2.5 py-1 rounded-full"
          style={{ background: 'var(--color-bg-tertiary)', color: 'var(--color-text-tertiary)' }}
        >
          v2.8
        </span>
      </div>

      <div
        className="rounded-xl p-6 mb-8 text-center"
        style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
      >
        <div className="flex items-center justify-center gap-2 mb-2" style={{ color: 'var(--color-accent)' }}>
          <CheckCircle2 size={18} />
          <span className="text-sm font-medium">{L('All systems running', 'كل الأنظمة شغالة')}</span>
        </div>
        <p className="text-xs mb-5" style={{ color: 'var(--color-text-tertiary)' }}>
          {L('Ollama inference engine, API server, and AI model are active.', 'محرك Ollama وسيرفر الـ API والموديل شغالين.')}
        </p>
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl text-sm font-medium transition-opacity cursor-pointer"
          style={{ background: 'var(--color-accent)', color: 'var(--color-on-accent)' }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.9')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
        >
          <MessageSquare size={18} />
          {L('Start Chatting', 'ابدأ الكلام')}
          <ArrowRight size={16} />
        </button>
      </div>

      <div className="flex flex-col gap-3 mb-8">
        <Section icon={Cpu} title={L('Keyboard Shortcuts', 'اختصارات الكيبورد')} defaultOpen>
          <div className="grid grid-cols-2 gap-2 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
            <div><kbd className="font-mono px-1.5 py-0.5 rounded" style={{ background: 'var(--color-bg-tertiary)' }}>Cmd+K</kbd> {L('Model picker', 'اختيار الموديل')}</div>
            <div><kbd className="font-mono px-1.5 py-0.5 rounded" style={{ background: 'var(--color-bg-tertiary)' }}>Cmd+I</kbd> {L('System panel', 'لوحة النظام')}</div>
            <div><kbd className="font-mono px-1.5 py-0.5 rounded" style={{ background: 'var(--color-bg-tertiary)' }}>Cmd+N</kbd> {L('New chat', 'محادثة جديدة')}</div>
          </div>
        </Section>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Self-hosted view: running on localhost (manual setup)
// ---------------------------------------------------------------------------
function SelfHostedView() {
  const ar = pcIsArabic();
  const L = (en: string, arabic: string) => (ar ? arabic : en);
  return (
    <>
      {/* Hero */}
      <div className="text-center mb-14">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
          style={{ background: 'var(--color-accent-subtle)', color: 'var(--color-accent)' }}
        >
          <Sparkles size={32} />
        </div>
        <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--color-text)' }}>
          Ultron
        </h1>
        <p
          className="text-sm mb-4 leading-relaxed max-w-md mx-auto"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {L('Private AI that runs on your hardware. Chat, tools, agents, and energy profiling — no cloud required.',
             'ذكاء اصطناعي بيشتغل على جهازك انت. محادثة وأدوات ووكلاء ومتابعة للطاقة، من غير أي سحابة.')}
        </p>
        <span
          className="inline-block text-[11px] font-mono px-2.5 py-1 rounded-full"
          style={{ background: 'var(--color-bg-tertiary)', color: 'var(--color-text-tertiary)' }}
        >
          v2.8
        </span>
      </div>

      {/* Desktop Download */}
      <div className="mb-10">
        <div
          className="rounded-xl p-8 text-center"
          style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
        >
          <div className="flex items-center justify-center gap-2 mb-1">
            <Monitor size={18} style={{ color: 'var(--color-text-secondary)' }} />
            <h2 className="text-base font-semibold" style={{ color: 'var(--color-text)' }}>
              {L('Desktop App', 'تطبيق الكمبيوتر')}
            </h2>
          </div>
          <p className="text-xs mb-6" style={{ color: 'var(--color-text-tertiary)' }}>
            {L('No installer yet: clone the repo, install it, then double-click Start Ultron.cmd.',
               'مفيش مثبّت لحد دلوقتي: نزّل الريبو، ثبّته، وبعدين دوس مرتين على Start Ultron.cmd.')}
          </p>

          <a
            href={INSTALL_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl text-sm font-medium transition-opacity cursor-pointer"
            style={{ background: 'var(--color-accent)', color: 'var(--color-on-accent)' }}
            onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.9')}
            onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
          >
            {L('How to install', 'إزاي تثبّت')}
            <ArrowRight size={18} />
          </a>
        </div>
      </div>

      {/* CLI + Browser sections */}
      <div className="flex flex-col gap-3 mb-10">
        <Section icon={Terminal} title={L('Command Line (macOS / Linux)', 'سطر الأوامر (macOS / Linux)')} defaultOpen>
          <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
            {L('Clone and install (Python 3.10+ required):', 'نزّل وثبّت (محتاج Python 3.10 أو أحدث):')}
          </p>
          <CodeBlock code={"git clone https://github.com/gorgsemon5-crypto/Atrees-Android-Arabic.git\ncd Atrees-Android-Arabic\nuv sync"} />
          <p className="text-xs mt-1" style={{ color: 'var(--color-text-secondary)' }}>
            {L('Then get started:', 'وبعدين ابدأ:')}
          </p>
          <CodeBlock code={"ultron init\nultron doctor\nultron chat"} />
        </Section>

        <Section icon={Globe} title={L('Browser App (Self-Hosted)', 'نسخة المتصفح (على جهازك)')}>
          <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
            {L('Launch the API server to get the full UI in your browser:', 'شغّل سيرفر الـ API عشان تفتح الواجهة كلها في المتصفح:')}
          </p>
          <CodeBlock code={"git clone https://github.com/gorgsemon5-crypto/Atrees-Android-Arabic.git\ncd Atrees-Android-Arabic\nuv sync --extra desktop\nultron serve --port 8000"} />
          <p className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
            {L('The chat, dashboard, energy profiling, and cost comparison all run locally on your machine.',
               'المحادثة واللوحة ومتابعة الطاقة ومقارنة التكلفة كلها بتشتغل على جهازك.')}
          </p>
        </Section>

        <Section icon={Globe} title={L('Docker (Cloud / VPS Deploy)', 'Docker (سيرفر أو VPS)')}>
          <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
            {L('Deploy with Docker Compose for a zero-setup hosted instance:', 'شغّله بـ Docker Compose عشان تطلع نسخة جاهزة من غير أي إعداد:')}
          </p>
          <CodeBlock code={"git clone https://github.com/gorgsemon5-crypto/Atrees-Android-Arabic.git\ncd Atrees-Android-Arabic\ndocker compose -f deploy/docker/docker-compose.yml up -d"} />
          <p className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
            {L('This starts both the API server and Ollama. The web UI is bundled and served automatically at port 8000.',
               'ده بيشغّل سيرفر الـ API وOllama مع بعض. الواجهة جاهزة وبتتقدم لوحدها على البورت 8000.')}
          </p>
        </Section>
      </div>

      {/* System Requirements */}
      <div
        className="rounded-xl px-6 py-5"
        style={{ background: 'var(--color-bg-secondary)', border: '1px solid var(--color-border)' }}
      >
        <div className="flex items-center gap-2 mb-3">
          <Cpu size={14} style={{ color: 'var(--color-text-tertiary)' }} />
          <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--color-text-tertiary)' }}>
            {L('System Requirements', 'متطلبات التشغيل')}
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
          <div>
            <div className="font-medium mb-0.5" style={{ color: 'var(--color-text)' }}>{L('Desktop App', 'تطبيق الكمبيوتر')}</div>
            {L('No prerequisites — everything is bundled', 'من غير أي متطلبات، كل حاجة جوه التطبيق')}
          </div>
          <div>
            <div className="font-medium mb-0.5" style={{ color: 'var(--color-text)' }}>{L('CLI / Self-Hosted', 'سطر الأوامر / على جهازك')}</div>
            {L('Python 3.10+ and an inference engine (Ollama recommended)', 'Python 3.10 أو أحدث ومحرك تشغيل (Ollama مفضّل)')}
          </div>
          <div>
            <div className="font-medium mb-0.5" style={{ color: 'var(--color-text)' }}>{L('Memory', 'الذاكرة')}</div>
            {L('8 GB+ RAM recommended', 'يفضّل 8 جيجا رام أو أكتر')}
          </div>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Main page — delegates to the context-appropriate view
// ---------------------------------------------------------------------------

export function GetStartedPage() {
  const context = useMemo(detectContext, []);

  return (
    <div className="flex-1 overflow-y-auto" dir={pcIsArabic() ? 'rtl' : 'ltr'}>
      <div className="max-w-2xl mx-auto px-6 py-16">
        {context === 'hosted' && <HostedView />}
        {context === 'desktop' && <DesktopView />}
        {context === 'selfhosted' && <SelfHostedView />}
      </div>
    </div>
  );
}
