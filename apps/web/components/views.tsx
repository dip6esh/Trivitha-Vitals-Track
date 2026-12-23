'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  GENDERS, RELATIONSHIPS, aggregate, ageFromDob, buildReport, chartSpecs, dateTimeLabel, filterReadings, groupByDay, initialOf, localInput, periodLabel, profileSchema,
  reportHtml, seriesOf, showTemp, textOf, trendFooter, type Gran, type RangeKey, type VitalKey,
} from '@trivitha/shared';
import { DeleteButton, ExportButtons, FilterBar, ProfileRail, ReadingForm, ViewBar } from './client-bits';
import { Icon } from './icons';
import { NoProfile } from './no-profile';
import { Freshness, Skeleton } from './shell';
import { Tip } from './tip';
import { ReadingTable, TrendChart, VitalList } from './vitals';
import { useActions, useAppData, useReadings, wipeLocalData } from '@/lib/data';

/** Shared start of every data screen: wait for data, handle "no profile yet". */
function useScreen() {
  const d = useAppData();
  const { rows, q } = useReadings();
  const loading = !d.ready || (!!d.active && q.isPending);
  return { ...d, rows, q, loading };
}
const Rail = ({ d }: { d: ReturnType<typeof useScreen> }) => (d.active ? <ProfileRail profiles={d.profiles} activeId={d.active.id} /> : null);

export function HomeView() {
  const d = useScreen();
  if (!d.ready) return <Skeleton />;
  if (!d.active) return <NoProfile />;
  if (d.loading) return <Skeleton />;
  const { active, rows, unit, tz } = d;
  const bp = seriesOf(rows, 'bp').slice(0, 30).reverse(), sugar = seriesOf(rows, 'sugar').slice(0, 30).reverse();
  const t = (iso: string) => new Date(iso).getTime();
  return (
    <div className="stack">
      <Rail d={d} />
      <div className="row between">
        <div>
          <h1>{active.fullName}</h1>
          <div className="muted">{active.relationship}, {ageFromDob(active.dateOfBirth)} years{active.heightCm ? `, ${active.heightCm} cm` : ''}. {rows.length}{rows.length >= 1000 ? '+' : ''} entries</div>
          <Freshness q={d.q} />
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

export function AddView() {
  const d = useScreen();
  const editId = useSearchParams().get('edit') ?? undefined;
  if (!d.ready) return <Skeleton />;
  if (!d.active) return <NoProfile />;
  if (d.loading) return <Skeleton />;
  const { active, rows, unit, tz } = d;
  const editing = editId ? rows.find((r) => r.id === editId) : undefined;
  const s = (v: number | null) => (v == null ? '' : String(v));
  const initial = editing && {
    systolic: s(editing.systolic), diastolic: s(editing.diastolic), sugar: s(editing.sugar), sugarContext: editing.sugarContext ?? '',
    spo2: s(editing.spo2), pulse: s(editing.pulse), temperature: s(showTemp(editing.temperatureC, unit)), weight: s(editing.weightKg),
    note: editing.note ?? '', when: localInput(editing.recordedAt, tz),
  };
  return (
    <div className="stack">
      <Rail d={d} />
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

export function HistoryView() {
  const d = useScreen();
  const sp = useSearchParams();
  if (!d.ready) return <Skeleton />;
  if (!d.active) return <NoProfile />;
  if (d.loading) return <Skeleton />;
  const one = (k: string) => sp.get(k) ?? '';
  const asc = one('sort') === 'asc';
  const rows = filterReadings(d.rows, { range: (one('range') || '30d') as RangeKey, from: one('from'), to: one('to'), vital: one('vital') as VitalKey | '', q: one('q'), asc }, d.tz, d.unit);
  return (
    <div className="stack">
      <Rail d={d} />
      <div className="row between">
        <div className="row">
          <h1>History</h1>
          <Tip text="Filter by date and measurement, or search a value or note. Readings are grouped by day. The arrows button switches between newest and oldest first." />
        </div>
        <span className="muted">{rows.length} shown, {asc ? 'oldest' : 'newest'} first</span>
      </div>
      <Freshness q={d.q} />
      <FilterBar q={one('q')} />
      <ReadingTable
        groups={groupByDay(rows, d.tz)} unit={d.unit} tz={d.tz}
        actions={(r) => (<><Link className="ib" href={`/add?edit=${r.id}`} aria-label="Edit reading" title="Edit reading"><Icon name="edit" /></Link><DeleteButton r={r} /></>)}
      />
    </div>
  );
}

const DAYS: Partial<Record<RangeKey, number>> = { '7d': 7, '30d': 30 };
export function TrendsView() {
  const d = useScreen();
  const sp = useSearchParams();
  if (!d.ready) return <Skeleton />;
  if (!d.active) return <NoProfile />;
  if (d.loading) return <Skeleton />;
  const one = (k: string) => sp.get(k) ?? '';
  const ctx = one('ctx');
  const all = d.rows.map((r) => (ctx && r.sugar != null && r.sugarContext !== ctx ? { ...r, sugar: null, sugarContext: null } : r));
  const range = (one('range') || '30d') as RangeKey;
  const rows = filterReadings(all, { range, from: one('from'), to: one('to') }, d.tz, d.unit);
  const days = DAYS[range];
  const before = days ? all.filter((r) => { const t = new Date(r.recordedAt).getTime(), n = Date.now(); return t < n - days * 864e5 && t >= n - 2 * days * 864e5; }) : null;
  const specs = chartSpecs(aggregate(rows, (one('gran') || 'each') as Gran, d.tz), d.unit);
  return (
    <div className="stack">
      <Rail d={d} />
      <div className="row">
        <h1>Trends</h1>
        <Tip text="Charts show what was recorded and are not a diagnosis. Daily, weekly and monthly views show averages, so different meal times are mixed unless you pick a sugar context." />
      </div>
      <Freshness q={d.q} />
      <ViewBar base="/analytics" trends />
      <div className="grid">{specs.map((c) => <TrendChart key={c.key} title={c.title} unit={c.unit} lines={c.lines} footer={trendFooter(c.key, rows, before, d.unit, days)} />)}</div>
      {specs.length === 0 && <div className="card empty"><p>No readings in this period. Add one or widen the dates.</p></div>}
    </div>
  );
}

export function ReportsView() {
  const d = useScreen();
  const sp = useSearchParams();
  const one = (k: string) => sp.get(k) ?? '';
  const range = (one('range') || '30d') as RangeKey;
  const report = useMemo(() => {
    if (!d.active || d.loading) return null;
    const rows = filterReadings(d.rows, { range, from: one('from'), to: one('to') }, d.tz, d.unit);
    const p = d.active;
    return buildReport({ profile: { fullName: p.fullName, relationship: p.relationship, gender: p.gender, dateOfBirth: p.dateOfBirth, heightCm: p.heightCm }, rows, periodLabel: periodLabel(range, one('from'), one('to'), rows, d.tz), unit: d.unit, tz: d.tz });
  }, [d.active, d.loading, d.rows, d.tz, d.unit, range, sp]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d.ready) return <Skeleton />;
  if (!d.active) return <NoProfile />;
  if (!report) return <Skeleton />;
  return (
    <div className="stack">
      <Rail d={d} />
      <div className="row">
        <h1>Health report</h1>
        <Tip text="Download the readings for this period. PDF opens your print dialog, so choose Save as PDF. Excel and CSV hold every reading, with NA for missing values." />
      </div>
      <ViewBar base="/reports" />
      <ExportButtons report={report} />
      <iframe className="preview" title="Report preview" srcDoc={reportHtml(report, { mode: 'preview' })} />
    </div>
  );
}

export function PeopleView() {
  const { ready, allProfiles, active, setActive } = useAppData();
  const { saveProfile, setArchived, deleteProfile } = useActions();
  const [mode, setMode] = useState<'none' | 'new' | string>('none');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!ready) return <Skeleton />;
  const editing = mode !== 'none' && mode !== 'new' ? allProfiles.find((p) => p.id === mode) : undefined;
  const showForm = mode === 'new' || !!editing;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), h = String(f.get('heightCm') ?? '').trim();
    const parsed = profileSchema.safeParse({ fullName: f.get('fullName'), dateOfBirth: f.get('dateOfBirth'), gender: f.get('gender'), relationship: f.get('relationship'), heightCm: h === '' ? null : Number(h) });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    const ok = await saveProfile(parsed.data, editing?.id);
    setBusy(false);
    if (!ok) return setError('Could not save. Please check your connection and try again.');
    setError(''); setMode('none');
  }

  return (
    <div className="stack">
      <div className="row between">
        <div className="row">
          <h1>People</h1>
          <Tip text="Tap a person to open their dashboard. Archiving hides a profile but keeps its history. Deleting removes it and its readings." />
        </div>
        {!showForm && <button className="ib primary" aria-label="Add profile" title="Add profile" onClick={() => { setMode('new'); setError(''); }}><Icon name="plus" /></button>}
      </div>
      {showForm && (
        <form key={mode} onSubmit={submit} className="card stack">
          <h2>{editing ? `Edit ${editing.fullName}` : 'Add a profile'}</h2>
          <div className="two">
            <label>Full name<input name="fullName" defaultValue={editing?.fullName} required /></label>
            <label>Date of birth<input name="dateOfBirth" type="date" defaultValue={editing?.dateOfBirth} required /></label>
            <label>Gender<select name="gender" defaultValue={editing?.gender ?? ''} required><option value="" disabled>Select…</option>{GENDERS.map((g) => <option key={g}>{g}</option>)}</select></label>
            <label>Relationship<select name="relationship" defaultValue={editing?.relationship ?? ''} required><option value="" disabled>Select…</option>{RELATIONSHIPS.map((r) => <option key={r}>{r}</option>)}</select></label>
            <label>Height (cm, optional)<input name="heightCm" type="number" step="0.1" min="1" max="299" defaultValue={editing?.heightCm ?? ''} /></label>
          </div>
          {error && <p role="alert" className="error">{error}</p>}
          <div className="two"><button type="button" onClick={() => setMode('none')}>Cancel</button><button className="primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save profile' : 'Add profile'}</button></div>
        </form>
      )}
      <div className="grid">
        {allProfiles.map((p) => (
          <div key={p.id} className={`card person ${p.archivedAt ? 'off' : ''}`}>
            <Link className="open" href="/" onClick={() => setActive(p.id)}>
              <span className="av">{initialOf(p.fullName)}</span>
              <span>
                <b>{p.fullName}{active?.id === p.id ? ' (open)' : ''}</b>
                <span className="muted">{p.relationship}, {ageFromDob(p.dateOfBirth)} years{p.archivedAt ? ', archived' : ''}</span>
                <span className="muted">Added {new Date(p.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </span>
            </Link>
            <div className="row between foot">
              <span />
              <span className="row">
                <button className="ib" aria-label="Edit profile" title="Edit profile" onClick={() => { setMode(p.id); setError(''); }}><Icon name="edit" /></button>
                <button className="ib" aria-label={p.archivedAt ? 'Restore profile' : 'Archive profile'} title={p.archivedAt ? 'Restore profile' : 'Archive profile'} onClick={() => setArchived(p.id, !p.archivedAt)}><Icon name="arch" /></button>
                {confirm === p.id
                  ? <button className="danger" onClick={async () => { await deleteProfile(p.id); setConfirm(''); }}>Confirm delete with all readings</button>
                  : <button className="ib" aria-label="Delete profile" title="Delete profile" onClick={() => setConfirm(p.id)}><Icon name="del" /></button>}
              </span>
            </div>
          </div>
        ))}
      </div>
      {allProfiles.length === 0 && !showForm && (
        <div className="empty"><Icon name="people" /><p>No profiles yet. Add yourself first, then family members.</p><button className="primary" onClick={() => setMode('new')}>Add profile</button></div>
      )}
    </div>
  );
}

export function SettingsView() {
  const { ready, username, unit, outbox } = useAppData();
  const { setUnit, clearLocal } = useActions();
  const [msg, setMsg] = useState('');
  if (!ready) return <Skeleton />;
  return (
    <div className="stack" style={{ maxWidth: 560 }}>
      <h1>Settings</h1>
      <div className="card stack">
        <h2>Temperature unit</h2>
        <label>Show temperature in<select value={unit} onChange={(e) => setUnit(e.target.value === 'F' ? 'F' : 'C')}><option value="C">Celsius (°C)</option><option value="F">Fahrenheit (°F)</option></select></label>
      </div>
      <div className="card stack">
        <h2>Saved on this device</h2>
        <p className="muted">To open quickly, Trivitha keeps the last data you viewed on this device for up to 7 days. It is removed when you log out. On a shared computer, always log out.</p>
        <button disabled={outbox.length > 0} onClick={async () => { await clearLocal(); setMsg('Cleared. Your data is still safe in your account.'); }}>Clear saved data on this device</button>
        {outbox.length > 0 && <p className="muted">Unsent readings are kept until they are sent.</p>}
        {msg && <p role="status" className="ok">{msg}</p>}
      </div>
      <div className="card"><span className="muted">Signed in as</span><br /><b>{username}</b></div>
    </div>
  );
}
