import { aggregate, chartSpecs, filterReadings, trendFooter, type Gran, type RangeKey } from '@trivitha/shared';
import { ProfileRail, ViewBar } from '@/components/client-bits';
import { NoProfile } from '@/components/no-profile';
import { Tip } from '@/components/tip';
import { TrendChart } from '@/components/vitals';
import { getPageData } from '@/lib/context';
import { Suspense } from 'react';

const DAYS: Partial<Record<RangeKey, number>> = { '7d': 7, '30d': 30 };
export default async function AnalyticsPage({ searchParams }: PageProps<'/analytics'>) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '');
  const { active, profiles, unit, tz, rows: fetched } = await getPageData(1000);
  if (!active) return <NoProfile />;
  // Optionally look at sugar from one meal context only.
  const ctx = one('ctx');
  const all = fetched.map((r) => (ctx && r.sugar != null && r.sugarContext !== ctx ? { ...r, sugar: null, sugarContext: null } : r));
  const range = (one('range') || '30d') as RangeKey;
  const rows = filterReadings(all, { range, from: one('from'), to: one('to') }, tz, unit);
  const days = DAYS[range];
  const before = days ? all.filter((r) => { const t = new Date(r.recordedAt).getTime(), n = Date.now(); return t < n - days * 864e5 && t >= n - 2 * days * 864e5; }) : null;
  const specs = chartSpecs(aggregate(rows, (one('gran') || 'each') as Gran, tz), unit);

  return (
    <div className="stack">
      <ProfileRail profiles={profiles} activeId={active.id} />
      <div className="row">
        <h1>Trends</h1>
        <Tip text="Charts show what was recorded and are not a diagnosis. Daily, weekly and monthly views show averages, so different meal times are mixed unless you pick a sugar context." />
      </div>
      <Suspense><ViewBar base="/analytics" trends /></Suspense>
      <div className="grid">
        {specs.map((c) => <TrendChart key={c.key} title={c.title} unit={c.unit} lines={c.lines} footer={trendFooter(c.key, rows, before, unit, days)} />)}
      </div>
      {specs.length === 0 && <div className="card empty"><p>No readings in this period. Add one or widen the dates.</p></div>}
    </div>
  );
}
