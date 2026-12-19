import Link from 'next/link';
import { filterReadings, groupByDay, readingFromRow, type RangeKey, type VitalKey } from '@trivitha/shared';
import { DeleteButton, FilterBar, ProfileRail } from '@/components/client-bits';
import { Icon } from '@/components/icons';
import { NoProfile } from '@/components/no-profile';
import { Tip } from '@/components/tip';
import { ReadingTable } from '@/components/vitals';
import { getContext } from '@/lib/context';

export default async function HistoryPage({ searchParams }: PageProps<'/history'>) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '');
  const { supabase, active, profiles, unit, tz } = await getContext();
  if (!active) return <NoProfile />;
  const { data } = await supabase.from('readings').select('*').eq('profile_id', active.id).order('recorded_at', { ascending: false }).limit(1000);
  const all = (data ?? []).map(readingFromRow);
  const asc = one('sort') === 'asc';
  const rows = filterReadings(all, { range: (one('range') || '30d') as RangeKey, from: one('from'), to: one('to'), vital: one('vital') as VitalKey | '', q: one('q'), asc }, tz, unit);

  return (
    <div className="stack">
      <ProfileRail profiles={profiles} activeId={active.id} />
      <div className="row between">
        <div className="row">
          <h1>History</h1>
          <Tip text="Filter by date and measurement, or search a value or note. Readings are grouped by day. The arrows button switches between newest and oldest first." />
        </div>
        <span className="muted">{rows.length} shown, {asc ? 'oldest' : 'newest'} first</span>
      </div>
      <FilterBar q={one('q')} />
      <ReadingTable
        groups={groupByDay(rows, tz)}
        unit={unit}
        tz={tz}
        actions={(r) => (
          <>
            <Link className="ib" href={`/add?edit=${r.id}`} aria-label="Edit reading" title="Edit reading"><Icon name="edit" /></Link>
            <DeleteButton id={r.id} />
          </>
        )}
      />
    </div>
  );
}
