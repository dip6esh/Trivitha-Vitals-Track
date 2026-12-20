import { buildReport, filterReadings, periodLabel, type RangeKey } from '@trivitha/shared';
import { ExportButtons, ProfileRail, ViewBar } from '@/components/client-bits';
import { NoProfile } from '@/components/no-profile';
import { Tip } from '@/components/tip';
import { getPageData } from '@/lib/context';
import { reportHtml } from '@trivitha/shared';
import { Suspense } from 'react';

export default async function ReportsPage({ searchParams }: PageProps<'/reports'>) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '');
  const { active, profiles, unit, tz, rows: all } = await getPageData(1000);
  if (!active) return <NoProfile />;
  const range = (one('range') || '30d') as RangeKey;
  const rows = filterReadings(all, { range, from: one('from'), to: one('to') }, tz, unit);
  const report = buildReport({
    profile: { fullName: active.fullName, relationship: active.relationship, gender: active.gender, dateOfBirth: active.dateOfBirth, heightCm: active.heightCm },
    rows, periodLabel: periodLabel(range, one('from'), one('to'), rows, tz), unit, tz,
  });

  return (
    <div className="stack">
      <ProfileRail profiles={profiles} activeId={active.id} />
      <div className="row">
        <h1>Health report</h1>
        <Tip text="Download the readings for this period. PDF opens your print dialog, so choose Save as PDF. Excel and CSV hold every reading, with NA for missing values." />
      </div>
      <Suspense><ViewBar base="/reports" /></Suspense>
      <ExportButtons report={report} />
      <iframe className="preview" title="Report preview" srcDoc={reportHtml(report, { mode: 'preview' })} />
    </div>
  );
}
