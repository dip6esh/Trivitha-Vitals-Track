'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { VITALS, SUGAR_CONTEXTS, initialOf, buildXlsx, reportCsv, reportFileName, reportHtml, reportSheet, SHEET_WIDTHS, type Report } from '@trivitha/shared';
import { deleteReading, saveReading, selectProfile } from '@/app/(app)/actions';
import { Icon } from './icons';

/** Remembers the person's time zone so dates show correctly on the server. */
export function TzCookie() {
  const router = useRouter();
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && !document.cookie.split('; ').includes(`tz=${tz}`)) {
      document.cookie = `tz=${tz}; path=/; max-age=31536000; samesite=lax`;
      router.refresh();
    }
  }, [router]);
  return null;
}

/** Remembers the active profile in a cookie, so later pages can fetch its readings while the profile list loads. */
export function ActiveCookie({ id }: { id: string | null }) {
  useEffect(() => {
    if (id && !document.cookie.split('; ').includes(`pid=${id}`)) document.cookie = `pid=${id}; path=/; max-age=31536000; samesite=lax`;
  }, [id]);
  return null;
}

type P = { id: string; fullName: string };
export function ProfilePicker({ profiles, activeId }: { profiles: P[]; activeId: string }) {
  const router = useRouter();
  const [, start] = useTransition();
  return (
    <label className="pick">
      <Icon name="people" />
      <select value={activeId} aria-label="Profile" onChange={(e) => start(async () => { await selectProfile(e.target.value); router.refresh(); })}>
        {profiles.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
      </select>
    </label>
  );
}

export function ProfileRail({ profiles, activeId }: { profiles: P[]; activeId: string }) {
  const router = useRouter();
  const [, start] = useTransition();
  return (
    <div className="rail">
      {profiles.map((p) => (
        <button key={p.id} aria-pressed={p.id === activeId} className={p.id === activeId ? 'on' : ''} onClick={() => start(async () => { await selectProfile(p.id); router.refresh(); })}>
          <span className="av">{initialOf(p.fullName)}</span>{p.fullName.split(' ')[0]}
        </button>
      ))}
      <Link href="/people"><span className="av new"><Icon name="plus" /></span>Manage</Link>
    </div>
  );
}

export function DeleteButton({ id }: { id: string }) {
  const router = useRouter();
  const [sure, setSure] = useState(false);
  const [busy, start] = useTransition();
  if (!sure) return <button className="ib" aria-label="Delete reading" title="Delete reading" onClick={() => setSure(true)}><Icon name="del" /></button>;
  return <button className="danger" disabled={busy} onClick={() => start(async () => { await deleteReading(id); router.refresh(); })}>{busy ? 'Deleting…' : 'Confirm delete'}</button>;
}

export function FilterBar({ q: q0 = '' }: { q?: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [q, setQ] = useState(q0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const range = sp.get('range') ?? '30d';
  const vital = sp.get('vital') ?? '';
  const asc = sp.get('sort') === 'asc';
  const set = (patch: Record<string, string>) => {
    const p = new URLSearchParams(sp.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    router.replace(`/history?${p.toString()}`);
  };
  const dirty = range !== '30d' || vital || q || sp.get('sort');
  return (
    <>
      <input type="search" aria-label="Search history" placeholder="Search date, value or note" value={q} onChange={(e) => { setQ(e.target.value); clearTimeout(timer.current); timer.current = setTimeout(() => set({ q: e.target.value }), 300); }} />
      <div className="bar">
        <label className="pick"><Icon name="cal" />
          <select aria-label="Date range" value={range} onChange={(e) => set({ range: e.target.value, from: '', to: '' })}>
            <option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="month">This month</option><option value="all">All time</option><option value="custom">Custom</option>
          </select>
        </label>
        <label className="pick"><Icon name="filter" />
          <select aria-label="Measurement" value={vital} onChange={(e) => set({ vital: e.target.value })}>
            <option value="">All vitals</option>{VITALS.map((v) => <option key={v.key} value={v.key}>{v.label}</option>)}
          </select>
        </label>
        <button className={`ib ${asc ? 'on' : ''}`} aria-label={asc ? 'Oldest first' : 'Newest first'} title={asc ? 'Oldest first' : 'Newest first'} onClick={() => set({ sort: asc ? '' : 'asc' })}><Icon name="sort" /></button>
        {dirty && <button className="ib" aria-label="Clear filters" title="Clear filters" onClick={() => { setQ(''); router.replace('/history'); }}><Icon name="x" /></button>}
      </div>
      {range === 'custom' && (
        <div className="two">
          <label>From<input type="date" defaultValue={sp.get('from') ?? ''} onChange={(e) => set({ from: e.target.value })} /></label>
          <label>To<input type="date" defaultValue={sp.get('to') ?? ''} onChange={(e) => set({ to: e.target.value })} /></label>
        </div>
      )}
    </>
  );
}

type Init = Partial<Record<'systolic' | 'diastolic' | 'sugar' | 'sugarContext' | 'spo2' | 'pulse' | 'temperature' | 'weight' | 'note' | 'when', string>>;
export function ReadingForm({ profileId, profileName, unit, readingId, initial = {} }: { profileId: string; profileName: string; unit: 'C' | 'F'; readingId?: string; initial?: Init }) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [ctx, setCtx] = useState(initial.sugarContext ?? '');
  const [open, setOpen] = useState({ weight: !!initial.weight, when: !!initial.when, note: !!initial.note });
  const toggle = (k: keyof typeof open) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const when = (fd.get('when') as string) || '';
    fd.set('recordedAt', when ? new Date(when).toISOString() : '');
    fd.set('sugarContext', ctx);
    fd.set('profileId', profileId);
    if (readingId) fd.set('id', readingId);
    setBusy(true);
    const res = await saveReading(fd);
    setBusy(false);
    if (res.error) return setError(res.error);
    setError('');
    router.refresh();
    if (readingId) router.push('/history');
    else setSaved(true);
  }

  if (saved) {
    return (
      <div className="card stack" role="status">
        <h2>Reading saved for {profileName}</h2>
        <div className="two">
          <button className="primary" onClick={() => { ref.current?.reset(); setCtx(''); setOpen({ weight: false, when: false, note: false }); setSaved(false); }}>Add another reading</button>
          <Link className="btn" href="/history">View history</Link>
        </div>
      </div>
    );
  }
  const num = (name: string, label: string, unitText: string, icon: 'bp' | 'sugar' | 'spo2' | 'pulse' | 'temperature') => (
    <label className="fld"><Icon name={icon} /><span>{label}</span>
      <input name={name} type="number" step="any" min="0" inputMode="decimal" placeholder="–" defaultValue={initial[name as keyof Init]} aria-label={label} /><em>{unitText}</em>
    </label>
  );
  return (
    <form ref={ref} onSubmit={submit} className="stack form">
      <div className="card flds">
        <div className="fld"><Icon name="bp" /><span>Blood pressure</span>
          <input name="systolic" type="number" min="0" inputMode="numeric" placeholder="–" defaultValue={initial.systolic} aria-label="Systolic" /><b>/</b>
          <input name="diastolic" type="number" min="0" inputMode="numeric" placeholder="–" defaultValue={initial.diastolic} aria-label="Diastolic" /><em>mmHg</em>
        </div>
        {num('sugar', 'Sugar', 'mg/dL', 'sugar')}
        <div className="seg" role="group" aria-label="Sugar context">
          {SUGAR_CONTEXTS.map((c) => (
            <button type="button" key={c} aria-pressed={ctx === c} className={ctx === c ? 'on' : ''} onClick={() => setCtx(ctx === c ? '' : c)}>{c}</button>
          ))}
        </div>
        {num('spo2', 'SpO₂', '%', 'spo2')}
        {num('pulse', 'Pulse', 'BPM', 'pulse')}
        {num('temperature', 'Temperature', `°${unit}`, 'temperature')}
      </div>
      <div className="extras">
        {([['weight', 'weight', 'Weight'], ['when', 'cal', 'Date'], ['note', 'note', 'Note']] as const).map(([k, icon, label]) => (
          <button type="button" key={k} className={open[k] ? 'on' : ''} aria-expanded={open[k]} onClick={() => toggle(k)}><Icon name={icon} />{label}</button>
        ))}
      </div>
      <div hidden={!open.weight}><label>Weight (kg)<input name="weight" type="number" step="any" min="0" inputMode="decimal" defaultValue={initial.weight} /></label></div>
      <div hidden={!open.when}><label>Date and time<input name="when" type="datetime-local" defaultValue={initial.when} /></label></div>
      <div hidden={!open.note}><label>Note<textarea name="note" rows={3} maxLength={500} defaultValue={initial.note} /></label></div>
      {error && <p role="alert" className="error">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? 'Saving…' : readingId ? 'Save changes' : 'Save reading'}</button>
    </form>
  );
}

const RANGE_OPTIONS: [string, string][] = [['today', 'Today'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['month', 'This month'], ['all', 'All time'], ['custom', 'Custom']];
const GRANS: [string, string][] = [['each', 'Each reading'], ['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly']];

/** Date range (and, for Trends, the view and sugar context) kept in the page address. */
export function ViewBar({ base, trends }: { base: '/analytics' | '/reports'; trends?: boolean }) {
  const router = useRouter();
  const sp = useSearchParams();
  const range = sp.get('range') ?? '30d';
  const gran = sp.get('gran') ?? 'each';
  const set = (patch: Record<string, string>) => {
    const p = new URLSearchParams(sp.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    router.replace(`${base}?${p.toString()}`);
  };
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="bar">
        <label className="pick"><Icon name="cal" />
          <select aria-label="Date range" value={range} onChange={(e) => set({ range: e.target.value, from: '', to: '' })}>
            {RANGE_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        {trends && (
          <label className="pick"><Icon name="sugar" />
            <select aria-label="Sugar context" value={sp.get('ctx') ?? ''} onChange={(e) => set({ ctx: e.target.value })}>
              <option value="">All sugar readings</option>{SUGAR_CONTEXTS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        )}
      </div>
      {range === 'custom' && (
        <div className="two">
          <label>From<input type="date" defaultValue={sp.get('from') ?? ''} onChange={(e) => set({ from: e.target.value })} /></label>
          <label>To<input type="date" defaultValue={sp.get('to') ?? ''} onChange={(e) => set({ to: e.target.value })} /></label>
        </div>
      )}
      {trends && (
        <div className="row chips" role="group" aria-label="View">
          {GRANS.map(([v, l]) => <button key={v} className={gran === v ? 'on' : ''} aria-pressed={gran === v} onClick={() => set({ gran: v === 'each' ? '' : v })}>{l}</button>)}
        </div>
      )}
    </div>
  );
}

function save(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportButtons({ report }: { report: Report }) {
  const empty = report.count === 0;
  const pdf = () => {
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0';
    f.srcdoc = reportHtml(report, { mode: 'print' });
    f.onload = () => {
      const title = document.title;
      document.title = `Health report ${report.profile.fullName}`; // browsers use this as the suggested file name
      f.contentWindow?.focus();
      f.contentWindow?.print();
      document.title = title;
      setTimeout(() => f.remove(), 60_000);
    };
    document.body.append(f);
  };
  return (
    <div className="exports">
      <button className="btn" disabled={empty} onClick={pdf}><Icon name="down" />PDF</button>
      <button className="btn" disabled={empty} onClick={() => save(reportFileName(report, 'xlsx'), buildXlsx('Readings', reportSheet(report), SHEET_WIDTHS) as BlobPart, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}><Icon name="down" />Excel</button>
      <button className="btn" disabled={empty} onClick={() => save(reportFileName(report, 'csv'), reportCsv(report), 'text/csv;charset=utf-8')}><Icon name="down" />CSV</button>
    </div>
  );
}
