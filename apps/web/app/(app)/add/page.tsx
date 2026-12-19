import { dateTimeLabel, localInput, readingFromRow, showTemp, textOf } from '@trivitha/shared';
import { ProfileRail, ReadingForm } from '@/components/client-bits';
import { Tip } from '@/components/tip';
import { NoProfile } from '@/components/no-profile';
import { getContext } from '@/lib/context';

export default async function AddPage({ searchParams }: PageProps<'/add'>) {
  const sp = await searchParams;
  const editId = typeof sp.edit === 'string' ? sp.edit : undefined;
  const { supabase, active, profiles, unit, tz } = await getContext();
  if (!active) return <NoProfile />;
  const { data } = await supabase.from('readings').select('*').eq('profile_id', active.id).order('recorded_at', { ascending: false }).limit(50);
  const rows = (data ?? []).map(readingFromRow);
  const editing = editId ? rows.find((r) => r.id === editId) : undefined;
  const s = (v: number | null) => (v == null ? '' : String(v));
  const initial = editing && {
    systolic: s(editing.systolic), diastolic: s(editing.diastolic), sugar: s(editing.sugar), sugarContext: editing.sugarContext ?? '',
    spo2: s(editing.spo2), pulse: s(editing.pulse), temperature: s(showTemp(editing.temperatureC, unit)), weight: s(editing.weightKg),
    note: editing.note ?? '', when: localInput(editing.recordedAt, tz),
  };

  return (
    <div className="stack">
      <ProfileRail profiles={profiles} activeId={active.id} />
      <div className="row">
        <h1>{editing ? 'Edit reading' : 'Add reading'}</h1>
        <Tip text="Every field is optional, but enter at least one. Blood pressure needs both numbers. Leave the date alone to use right now." />
      </div>
      <div className="cols">
        <ReadingForm key={`${active.id}-${editing?.id ?? 'new'}`} profileId={active.id} profileName={active.fullName} unit={unit} readingId={editing?.id} initial={initial} />
        <aside className="card side">
          <h2>Last readings for {active.fullName}</h2>
          {rows.slice(0, 5).map((r) => (
            <div key={r.id}><span className="muted">{dateTimeLabel(r.recordedAt, tz)}</span><span>BP {textOf(r, 'bp', unit) ?? 'NA'}, sugar {r.sugar ?? 'NA'}, SpO₂ {r.spo2 ?? 'NA'}</span></div>
          ))}
          {rows.length === 0 && <span className="muted">Nothing recorded yet.</span>}
        </aside>
      </div>
    </div>
  );
}
