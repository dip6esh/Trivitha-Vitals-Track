import { z } from 'zod';

export const SUGAR_CONTEXTS = ['Fasting', 'Before meal', 'After meal', 'Random'] as const;
export type SugarContext = (typeof SUGAR_CONTEXTS)[number];
export type TempUnit = 'C' | 'F';
export type VitalKey = 'bp' | 'sugar' | 'spo2' | 'pulse' | 'temperature' | 'weight';

export const VITALS: { key: VitalKey; label: string; short: string; unit: string }[] = [
  { key: 'bp', label: 'Blood pressure', short: 'BP', unit: 'mmHg' },
  { key: 'sugar', label: 'Blood sugar', short: 'Sugar', unit: 'mg/dL' },
  { key: 'spo2', label: 'Oxygen (SpO₂)', short: 'SpO₂', unit: '%' },
  { key: 'pulse', label: 'Pulse', short: 'Pulse', unit: 'BPM' },
  { key: 'temperature', label: 'Temperature', short: 'Temp', unit: '°C' },
  { key: 'weight', label: 'Weight', short: 'Weight', unit: 'kg' },
];
export const unitOf = (k: VitalKey, t: TempUnit) => (k === 'temperature' ? `°${t}` : VITALS.find((v) => v.key === k)!.unit);

export type ReadingValues = {
  recordedAt: string;
  systolic: number | null;
  diastolic: number | null;
  sugar: number | null;
  sugarContext: SugarContext | null;
  spo2: number | null;
  pulse: number | null;
  temperatureC: number | null;
  weightKg: number | null;
  note: string | null;
};
export type Reading = ReadingValues & { id: string; profileId: string };

type Row = {
  id: string; profile_id: string; recorded_at: string; systolic: number | null; diastolic: number | null;
  sugar_mg_dl: number | string | null; sugar_context: string | null; spo2: number | string | null; pulse: number | null;
  temperature_c: number | string | null; weight_kg: number | string | null; note: string | null;
};
const n = (v: number | string | null) => (v == null ? null : Number(v));

export const readingFromRow = (r: Row): Reading => ({
  id: r.id, profileId: r.profile_id, recordedAt: r.recorded_at, systolic: r.systolic, diastolic: r.diastolic,
  sugar: n(r.sugar_mg_dl), sugarContext: r.sugar_context as SugarContext | null, spo2: n(r.spo2), pulse: r.pulse,
  temperatureC: n(r.temperature_c), weightKg: n(r.weight_kg), note: r.note,
});

export const readingToRow = (v: ReadingValues) => ({
  recorded_at: v.recordedAt, systolic: v.systolic, diastolic: v.diastolic, sugar_mg_dl: v.sugar, sugar_context: v.sugarContext,
  spo2: v.spo2, pulse: v.pulse, temperature_c: v.temperatureC, weight_kg: v.weightKg, note: v.note,
});

const range = (min: number, max: number) => z.number().min(min).max(max).nullable();
const valuesSchema = z
  .object({
    recordedAt: z.iso.datetime(),
    systolic: range(40, 300), diastolic: range(20, 200), sugar: range(10, 1500),
    sugarContext: z.enum(SUGAR_CONTEXTS).nullable(), spo2: range(50, 100), pulse: range(20, 300),
    temperatureC: range(30, 45), weightKg: range(1, 700), note: z.string().trim().max(500).nullable(),
  })
  .refine((v) => (v.systolic == null) === (v.diastolic == null), { message: 'Blood pressure needs both numbers' })
  .refine((v) => [v.systolic, v.sugar, v.spo2, v.pulse, v.temperatureC, v.weightKg].some((x) => x != null), { message: 'Enter at least one measurement' });

export const cToF = (c: number) => Math.round((c * 9) / 5 * 10 + 320) / 10;
export const fToC = (f: number) => Math.round(((f - 32) * 5) / 9 * 10) / 10;
export const showTemp = (c: number | null, u: TempUnit) => (c == null ? null : u === 'F' ? cToF(c) : c);

export type ReadingForm = Partial<Record<'systolic' | 'diastolic' | 'sugar' | 'sugarContext' | 'spo2' | 'pulse' | 'temperature' | 'weight' | 'note' | 'recordedAt', string | null>>;

/** Turns what someone typed into validated values, or one clear message. */
export function parseReadingForm(f: ReadingForm, unit: TempUnit): { ok: true; data: ReadingValues } | { ok: false; error: string } {
  const label: Record<string, string> = { systolic: 'Systolic', diastolic: 'Diastolic', sugar: 'Sugar', spo2: 'SpO₂', pulse: 'Pulse', temperature: 'Temperature', weight: 'Weight' };
  const out: Record<string, number | null> = {};
  for (const k of Object.keys(label)) {
    const s = (f[k as keyof ReadingForm] ?? '').trim();
    if (s === '') { out[k] = null; continue; }
    const v = Number(s);
    if (!Number.isFinite(v)) return { ok: false, error: `${label[k]} must be a number` };
    out[k] = v;
  }
  const when = f.recordedAt ? new Date(f.recordedAt) : new Date();
  if (Number.isNaN(when.getTime())) return { ok: false, error: 'Enter a valid date and time' };
  if (when.getTime() > Date.now() + 5 * 60_000) return { ok: false, error: 'The date and time cannot be in the future' };
  const parsed = valuesSchema.safeParse({
    recordedAt: when.toISOString(), systolic: out.systolic, diastolic: out.diastolic, sugar: out.sugar,
    sugarContext: out.sugar != null && f.sugarContext ? f.sugarContext : null, spo2: out.spo2, pulse: out.pulse,
    temperatureC: out.temperature == null ? null : unit === 'F' ? fToC(out.temperature) : out.temperature,
    weightKg: out.weight, note: f.note?.trim() ? f.note.trim() : null,
  });
  if (parsed.success) return { ok: true, data: parsed.data as ReadingValues };
  const issue = parsed.error.issues[0];
  const field = String(issue.path[0] ?? '');
  const bad: Record<string, string> = { systolic: 'Systolic', diastolic: 'Diastolic', sugar: 'Sugar', spo2: 'SpO₂', pulse: 'Pulse', temperatureC: 'Temperature', weightKg: 'Weight' };
  return { ok: false, error: bad[field] && issue.code !== 'custom' ? `${bad[field]} looks out of range` : issue.message };
}

// ---- Dates, shown in the person's own time zone ----
const fmt = (tz: string, o: Intl.DateTimeFormatOptions, iso: string, loc = 'en-IN') => new Intl.DateTimeFormat(loc, { timeZone: tz, ...o }).format(new Date(iso));
export const dayKey = (iso: string, tz: string) => fmt(tz, {}, iso, 'en-CA');
export const dayLabel = (iso: string, tz: string) => fmt(tz, { weekday: 'short', day: 'numeric', month: 'short' }, iso);
export const timeLabel = (iso: string, tz: string) => fmt(tz, { hour: 'numeric', minute: '2-digit' }, iso).replace(/\s/g, ' ');
export const dateTimeLabel = (iso: string, tz: string) => `${fmt(tz, { day: 'numeric', month: 'short' }, iso)}, ${timeLabel(iso, tz)}`;
export const localInput = (iso: string, tz: string) => `${dayKey(iso, tz)}T${fmt(tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, iso, 'en-GB')}`;

// ---- Filtering, grouping, summaries ----
export type RangeKey = 'today' | '7d' | '30d' | 'month' | 'all' | 'custom';
export type Filters = { range: RangeKey; from?: string; to?: string; vital?: VitalKey | ''; q?: string; asc?: boolean };

const has = (r: Reading, k: VitalKey) =>
  k === 'bp' ? r.systolic != null : k === 'sugar' ? r.sugar != null : k === 'spo2' ? r.spo2 != null : k === 'pulse' ? r.pulse != null : k === 'temperature' ? r.temperatureC != null : r.weightKg != null;

export function filterReadings(all: Reading[], f: Filters, tz: string, unit: TempUnit, now = new Date()): Reading[] {
  const today = dayKey(now.toISOString(), tz);
  const q = f.q?.trim().toLowerCase();
  const out = all.filter((r) => {
    const d = dayKey(r.recordedAt, tz);
    if (f.range === 'today' && d !== today) return false;
    if (f.range === '7d' && new Date(r.recordedAt).getTime() < now.getTime() - 7 * 864e5) return false;
    if (f.range === '30d' && new Date(r.recordedAt).getTime() < now.getTime() - 30 * 864e5) return false;
    if (f.range === 'month' && d.slice(0, 7) !== today.slice(0, 7)) return false;
    if (f.range === 'custom' && ((f.from && d < f.from) || (f.to && d > f.to))) return false;
    if (f.vital && !has(r, f.vital)) return false;
    if (q) {
      const text = [dateTimeLabel(r.recordedAt, tz), dayLabel(r.recordedAt, tz), r.systolic && `${r.systolic}/${r.diastolic}`, r.sugar, r.sugarContext, r.spo2, r.pulse, showTemp(r.temperatureC, unit), r.weightKg, r.note].filter((x) => x != null && x !== '').join(' ').toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });
  out.sort((a, b) => (f.asc ? 1 : -1) * (new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()));
  return out;
}

export function groupByDay(rows: Reading[], tz: string) {
  const groups: { key: string; label: string; items: Reading[] }[] = [];
  for (const r of rows) {
    const key = dayKey(r.recordedAt, tz);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.items.push(r);
    else groups.push({ key, label: dayLabel(r.recordedAt, tz), items: [r] });
  }
  return groups;
}
export const countLabel = (n: number) => `${n} ${n === 1 ? 'reading' : 'readings'}`;

export function valueOf(r: Reading, k: VitalKey, unit: TempUnit): number | null {
  return k === 'bp' ? r.systolic : k === 'sugar' ? r.sugar : k === 'spo2' ? r.spo2 : k === 'pulse' ? r.pulse : k === 'temperature' ? showTemp(r.temperatureC, unit) : r.weightKg;
}
export const textOf = (r: Reading, k: VitalKey, unit: TempUnit) => (k === 'bp' ? (r.systolic == null ? null : `${r.systolic}/${r.diastolic}`) : valueOf(r, k, unit)?.toString() ?? null);

/** Newest-first readings that have this vital. */
export const seriesOf = (rows: Reading[], k: VitalKey) => rows.filter((r) => has(r, k));

/** Change from the previous reading. Sugar is only compared within the same meal context. */
export function deltaOf(rows: Reading[], k: VitalKey, unit: TempUnit): string | null {
  const s = seriesOf(rows, k);
  const latest = s[0];
  if (!latest) return null;
  const prev = k === 'sugar' ? s.slice(1).find((r) => r.sugarContext === latest.sugarContext) : s[1];
  if (!prev) return null;
  const d = (v: (r: Reading) => number | null) => Math.round(((v(latest) ?? 0) - (v(prev) ?? 0)) * 10) / 10;
  const sg = (x: number) => (x > 0 ? '+' : '') + x;
  if (k === 'bp') return `${sg(d((r) => r.systolic))} / ${sg(d((r) => r.diastolic))}`;
  const x = d((r) => valueOf(r, k, unit));
  return x === 0 ? 'No change' : `${x > 0 ? '↑' : '↓'} ${Math.abs(x)}`;
}
