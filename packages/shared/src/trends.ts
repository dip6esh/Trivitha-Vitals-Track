import { dayKey, showTemp, type Reading, type SugarContext, type TempUnit, type VitalKey, valueOf } from './readings';

export type Gran = 'each' | 'day' | 'week' | 'month';
export type Point = {
  t: number; n: number; systolic: number | null; diastolic: number | null; sugar: number | null; sugarContext: SugarContext | null;
  spo2: number | null; pulse: number | null; temperatureC: number | null; weightKg: number | null;
};
export type ChartLine = { name: string; color: string; points: { t: number; v: number; tip?: string }[] };
export type ChartSpec = { key: VitalKey; title: string; unit: string; lines: ChartLine[] };

export const CHART_COLORS = ['#7A6AF0', '#2B9C7B'] as const;
const avg = (a: (number | null)[]) => {
  const v = a.filter((x): x is number => x != null);
  return v.length ? Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10 : null;
};

/** Oldest-first points: one per reading, or the average per day, week (Monday start) or month. */
export function aggregate(rows: Reading[], gran: Gran, tz: string): Point[] {
  const toPoint = (list: Reading[], t: number): Point => ({
    t, n: list.length, systolic: avg(list.map((r) => r.systolic)), diastolic: avg(list.map((r) => r.diastolic)), sugar: avg(list.map((r) => r.sugar)),
    sugarContext: list.length === 1 ? list[0].sugarContext : null, spo2: avg(list.map((r) => r.spo2)), pulse: avg(list.map((r) => r.pulse)),
    temperatureC: avg(list.map((r) => r.temperatureC)), weightKg: avg(list.map((r) => r.weightKg)),
  });
  if (gran === 'each') return [...rows].reverse().map((r) => toPoint([r], new Date(r.recordedAt).getTime()));
  const buckets = new Map<string, Reading[]>();
  for (const r of rows) {
    let key = dayKey(r.recordedAt, tz);
    if (gran === 'month') key = `${key.slice(0, 7)}-01`;
    if (gran === 'week') {
      const d = new Date(`${key}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      key = d.toISOString().slice(0, 10);
    }
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(r);
  }
  return [...buckets].sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, list]) => toPoint(list, new Date(`${key}T12:00:00Z`).getTime()));
}

export function chartSpecs(points: Point[], unit: TempUnit): ChartSpec[] {
  const line = (name: string, color: string, get: (p: Point) => number | null, tip?: (p: Point, v: number) => string): ChartLine => ({
    name, color, points: points.filter((p) => get(p) != null).map((p) => ({ t: p.t, v: get(p)!, tip: tip?.(p, get(p)!) ?? String(get(p)) })),
  });
  const [c1, c2] = CHART_COLORS;
  const specs: ChartSpec[] = [
    { key: 'bp', title: 'Blood pressure', unit: 'mmHg', lines: [line('Systolic', c1, (p) => p.systolic), line('Diastolic', c2, (p) => p.diastolic)] },
    { key: 'sugar', title: 'Blood sugar', unit: 'mg/dL', lines: [line('Sugar', c1, (p) => p.sugar, (p, v) => `${v}${p.sugarContext ? ` ${p.sugarContext}` : ''}`)] },
    { key: 'spo2', title: 'Oxygen (SpO₂)', unit: '%', lines: [line('SpO₂', c1, (p) => p.spo2)] },
    { key: 'pulse', title: 'Pulse rate', unit: 'BPM', lines: [line('Pulse', c1, (p) => p.pulse)] },
    { key: 'temperature', title: 'Temperature', unit: `°${unit}`, lines: [line('Temperature', c1, (p) => showTemp(p.temperatureC, unit))] },
    { key: 'weight', title: 'Weight', unit: 'kg', lines: [line('Weight', c1, (p) => p.weightKg)] },
  ];
  return specs.filter((s) => s.lines.some((l) => l.points.length));
}

export type Stats = { n: number; min: number; max: number; avg: number };
/** Lowest, highest and average of one vital (systolic for blood pressure). */
export function statsOf(rows: Reading[], k: VitalKey, unit: TempUnit): Stats | null {
  const v = rows.map((r) => valueOf(r, k, unit)).filter((x): x is number => x != null);
  if (!v.length) return null;
  return { n: v.length, min: Math.min(...v), max: Math.max(...v), avg: Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10 };
}

const f1 = (n: number) => String(Math.round(n * 10) / 10);
/** One line under a chart: average, lowest, highest, and the change from the previous period when known. */
export function trendFooter(key: VitalKey, now: Reading[], before: Reading[] | null, unit: TempUnit, days?: number): string | undefined {
  const s = statsOf(now, key, unit);
  if (!s) return undefined;
  let text = `Average ${f1(s.avg)}, lowest ${f1(s.min)}, highest ${f1(s.max)}`;
  const p = before && statsOf(before, key, unit);
  if (p && days) {
    const d = Math.round((s.avg - p.avg) * 10) / 10;
    text += `. ${d === 0 ? 'Same average as' : `${d > 0 ? '↑' : '↓'} ${f1(Math.abs(d))} compared with`} the previous ${days} days`;
  }
  return text;
}
