import Link from 'next/link';
import { ageFromDob, groupByDay, readingFromRow, seriesOf } from '@trivitha/shared';
import { ProfileRail } from '@/components/client-bits';
import { NoProfile } from '@/components/no-profile';
import { ReadingTable, TrendChart, VitalList } from '@/components/vitals';
import { getContext } from '@/lib/context';

export default async function Home() {
  const { supabase, active, profiles, unit, tz } = await getContext();
  if (!active) return <NoProfile />;
  const { data, count } = await supabase.from('readings').select('*', { count: 'exact' }).eq('profile_id', active.id).order('recorded_at', { ascending: false }).limit(500);
  const rows = (data ?? []).map(readingFromRow);
  const bp = seriesOf(rows, 'bp').slice(0, 30).reverse();
  const sugar = seriesOf(rows, 'sugar').slice(0, 30).reverse();
  const t = (iso: string) => new Date(iso).getTime();

  return (
    <div className="stack">
      <ProfileRail profiles={profiles} activeId={active.id} />
      <div className="row between">
        <div>
          <h1>{active.fullName}</h1>
          <div className="muted">{active.relationship}, {ageFromDob(active.dateOfBirth)} years{active.heightCm ? `, ${active.heightCm} cm` : ''}. {count ?? 0} entries</div>
        </div>
        <Link className="btn primary mob" href="/add">Add reading</Link>
      </div>
      <VitalList rows={rows} unit={unit} tz={tz} />
      <div className="grid">
        <TrendChart title="Blood pressure" unit="mmHg" lines={[
          { color: 'var(--v)', points: bp.map((r) => ({ t: t(r.recordedAt), v: r.systolic! })) },
          { color: 'var(--ok)', points: bp.map((r) => ({ t: t(r.recordedAt), v: r.diastolic! })) },
        ]} />
        <TrendChart title="Blood sugar" unit="mg/dL" lines={[{ color: 'var(--v)', points: sugar.map((r) => ({ t: t(r.recordedAt), v: r.sugar!, tip: `${r.sugar} ${r.sugarContext ?? ''}` })) }]} />
      </div>
      <div className="row between"><h2>Recent readings</h2><Link className="btn" href="/history">See all</Link></div>
      <ReadingTable groups={[{ key: 'recent', label: '', items: rows.slice(0, 4) }].filter((g) => g.items.length)} unit={unit} tz={tz} grouped={false} />
      {rows.length === 0 && <p className="muted">No readings yet. Tap Add reading to record the first one.</p>}
    </div>
  );
}
