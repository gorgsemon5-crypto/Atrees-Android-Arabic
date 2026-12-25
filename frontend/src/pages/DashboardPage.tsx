import { EnergyDashboard } from '../components/Dashboard/EnergyDashboard';
import { CostComparison } from '../components/Dashboard/CostComparison';
import { TraceDebugger } from '../components/Dashboard/TraceDebugger';
import { pcIsArabic } from '../lib/pcLanguage';

export function DashboardPage() {
  const ar = pcIsArabic();
  const L = (en: string, arabic: string) => (ar ? arabic : en);
  const now = new Date();
  const stamp = now.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

  return (
    <div className="flex-1 overflow-y-auto px-6 py-10" dir={ar ? 'rtl' : 'ltr'}>
      <div className="max-w-5xl mx-auto">
        <header className="mb-6">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-semibold" style={{ color: 'var(--color-text)' }}>
              {L('System Overview', 'نظرة على النظام')}
            </h1>
            <div className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
              {stamp}
            </div>
          </div>
          <p className="text-sm mt-2 max-w-2xl" style={{ color: 'var(--color-text-secondary)' }}>
            {L('Live telemetry for the on-device inference engine — power draw, token throughput, and cost savings versus cloud APIs.',
               'قراءات حية من محرك التشغيل على الجهاز: استهلاك الكهرباء، وسرعة التوكنز، والتوفير مقابل الـ APIs السحابية.')}
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          <EnergyDashboard />
          <CostComparison />
        </div>

        <TraceDebugger />
      </div>
    </div>
  );
}
