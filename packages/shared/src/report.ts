import { SUGAR_CONTEXTS, VITALS, countLabel, dayLabel, dayKey, groupByDay, showTemp, timeLabel, type Reading, type RangeKey, type TempUnit, type VitalKey, valueOf } from './readings';
import { aggregate, chartSpecs, type ChartSpec } from './trends';

export type ReportProfile = { fullName: string; relationship: string; gender: string; dateOfBirth: string; heightCm: number | null };
export type SummaryRow = { label: string; count: number; latest: string; lowest: string; highest: string; average: string };
export type Report = {
  profile: ReportProfile & { age: number };
  periodLabel: string; generatedAt: string; unit: TempUnit; tz: string; count: number;
  headers: string[]; flat: (string | number)[][];
  groups: { key: string; label: string; rows: string[][] }[];
  summary: SummaryRow[]; charts: ChartSpec[];
};

const NA = 'NA';
const longDate = (iso: string, tz: string) => new Intl.DateTimeFormat('en-IN', { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
const full = (iso: string, tz: string) => `${longDate(iso, tz)}, ${timeLabel(iso, tz)}`;
const age = (dob: string, now: Date) => { const d = new Date(dob); let a = now.getFullYear() - d.getFullYear(); if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a--; return Math.max(a, 0); };
const num = (v: number) => String(Math.round(v * 10) / 10);

export function periodLabel(range: RangeKey, from: string | undefined, to: string | undefined, rows: Reading[], tz: string, now = new Date()): string {
  const iso = now.toISOString(), day = (ms: number) => longDate(new Date(ms).toISOString(), tz);
  if (range === 'today') return `Today, ${longDate(iso, tz)}`;
  if (range === '7d' || range === '30d') { const n = range === '7d' ? 7 : 30; return `Last ${n} days (${day(now.getTime() - n * 864e5)} to ${longDate(iso, tz)})`; }
  if (range === 'month') return `This month (${new Intl.DateTimeFormat('en-IN', { timeZone: tz, month: 'long', year: 'numeric' }).format(now)})`;
  if (range === 'custom') { const f = (d?: string) => (d ? longDate(`${d}T12:00:00Z`, 'UTC') : ''); return from && to ? `${f(from)} to ${f(to)}` : from ? `From ${f(from)}` : to ? `Up to ${f(to)}` : 'All time'; }
  return rows.length ? `All time (${longDate(rows[rows.length - 1].recordedAt, tz)} to ${longDate(rows[0].recordedAt, tz)})` : 'All time';
}

export function buildReport(input: { profile: ReportProfile; rows: Reading[]; periodLabel: string; unit: TempUnit; tz: string; now?: Date }): Report {
  const { profile, rows, unit, tz } = input, now = input.now ?? new Date();
  const headers = ['Date and time', 'BP (mmHg)', 'Sugar (mg/dL)', 'Sugar context', 'SpO₂ (%)', 'Pulse (BPM)', `Temperature (°${unit})`, 'Weight (kg)', 'Notes'];
  const cells = (r: Reading): (string | number)[] => [
    full(r.recordedAt, tz), r.systolic == null ? NA : `${r.systolic}/${r.diastolic}`, r.sugar ?? NA, r.sugar != null && r.sugarContext ? r.sugarContext : NA,
    r.spo2 ?? NA, r.pulse ?? NA, showTemp(r.temperatureC, unit) ?? NA, r.weightKg ?? NA, r.note ?? '',
  ];

  const stat = (label: string, list: Reading[], get: (r: Reading) => number | null, fmt = num): SummaryRow | null => {
    const v = list.map((r) => ({ v: get(r), r })).filter((x): x is { v: number; r: Reading } => x.v != null);
    if (!v.length) return null;
    const vals = v.map((x) => x.v);
    return { label, count: v.length, latest: fmt(v[0].v), lowest: fmt(Math.min(...vals)), highest: fmt(Math.max(...vals)), average: num(vals.reduce((s, x) => s + x, 0) / vals.length) };
  };
  const summary = [
    stat('Blood pressure, systolic (mmHg)', rows, (r) => r.systolic), stat('Blood pressure, diastolic (mmHg)', rows, (r) => r.diastolic),
    ...SUGAR_CONTEXTS.map((c) => stat(`Blood sugar, ${c.toLowerCase()} (mg/dL)`, rows.filter((r) => r.sugarContext === c), (r) => r.sugar)),
    stat('Blood sugar, no context given (mg/dL)', rows.filter((r) => r.sugar != null && !r.sugarContext), (r) => r.sugar),
    ...VITALS.filter((v) => ['spo2', 'pulse', 'temperature', 'weight'].includes(v.key)).map((v) => stat(`${v.label} (${v.key === 'temperature' ? `°${unit}` : v.unit})`, rows, (r) => valueOf(r, v.key as VitalKey, unit))),
  ].filter((x): x is SummaryRow => x != null);

  return {
    profile: { ...profile, age: age(profile.dateOfBirth, now) }, periodLabel: input.periodLabel, generatedAt: full(now.toISOString(), tz), unit, tz, count: rows.length,
    headers, flat: rows.map(cells),
    groups: groupByDay(rows, tz).map((g) => ({ key: g.key, label: `${g.label}, ${countLabel(g.items.length)}`, rows: g.items.map((r) => { const c = cells(r).map(String); c[0] = timeLabel(r.recordedAt, tz); return c; }) })),
    summary, charts: chartSpecs(aggregate(rows, 'each', tz), unit),
  };
}

const guard = (s: string) => (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s);
export function reportCsv(rep: Report): string {
  const q = (v: string | number) => (typeof v === 'number' ? String(v) : `"${guard(v).replace(/"/g, '""')}"`);
  return `\uFEFF${[rep.headers, ...rep.flat].map((r) => r.map(q).join(',')).join('\r\n')}\r\n`;
}
export const reportSheet = (rep: Report) => [rep.headers, ...rep.flat];
export const SHEET_WIDTHS = [20, 12, 14, 14, 10, 12, 18, 12, 40];
export const reportFileName = (rep: Report, ext: string) => `trivitha-${rep.profile.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'report'}-${new Date().toISOString().slice(0, 10)}.${ext}`;

// ---------- print-ready HTML (the same file is used for the PDF on web and mobile) ----------
const e = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function chartSvg(c: ChartSpec, tz: string): string {
  const all = c.lines.flatMap((l) => l.points);
  const lo = Math.floor(Math.min(...all.map((p) => p.v)) - 3), hi = Math.ceil(Math.max(...all.map((p) => p.v)) + 3);
  const t0 = Math.min(...all.map((p) => p.t)), t1 = Math.max(...all.map((p) => p.t));
  const X = (t: number) => (t1 === t0 ? 162 : 30 + ((t - t0) / (t1 - t0)) * 264), Y = (v: number) => 110 - ((v - lo) / (hi - lo)) * 100;
  const d = (t: number) => new Intl.DateTimeFormat('en-IN', { timeZone: tz, day: 'numeric', month: 'short' }).format(new Date(t));
  const grid = [lo, Math.round((lo + hi) / 2), hi].map((v) => `<path d="M30 ${Y(v)}H294" stroke="#e2e4ec"/><text x="0" y="${Y(v) + 3}">${v}</text>`).join('');
  const lines = c.lines.map((l) => `<polyline fill="none" stroke="${l.color}" stroke-width="1.8" stroke-linejoin="round" points="${l.points.map((p) => `${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')}"/>${l.points.map((p, i) => `<circle cx="${X(p.t).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="${i === l.points.length - 1 ? 3.5 : 1.8}" fill="${l.color}"/>`).join('')}`).join('');
  return `<svg viewBox="0 0 300 130" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${e(c.title)} trend">${grid}${lines}<text x="30" y="128">${d(t0)}</text><text x="294" y="128" text-anchor="end">${d(t1)}</text></svg>`;
}

export type HtmlMode = 'print' | 'preview' | 'file';
/**
 * One report layout for every use. All sizes are relative to the root font size, so the layout scales with the page:
 * print = a browser's print dialog (A4, 12 mm margins); preview = an A4 sheet on screen; file = a PDF made on a phone.
 */
export function reportHtml(rep: Report, opts: { mode?: HtmlMode } = {}): string {
  const mode = opts.mode ?? 'print';
  const p = rep.profile;
  const chart = (c: ChartSpec) => `<figure><figcaption><b>${e(c.title)}</b> <span>${e(c.unit)}</span></figcaption>${chartSvg(c, rep.tz)}<small>${c.lines[0].points.length} readings${c.lines.length > 1 ? '. Purple is systolic, green is diastolic' : ''}</small></figure>`;
  const widths = [9, 11, 10, 13, 8, 9, 12, 9, 19];
  const table = rep.groups.length
    ? `<table class="log"><colgroup>${widths.map((w) => `<col style="width:${w}%">`).join('')}</colgroup><thead><tr>${rep.headers.map((h) => `<th>${e(h)}</th>`).join('')}</tr></thead>${rep.groups.map((g) => `<tbody><tr class="day"><td colspan="${rep.headers.length}">${e(g.label)}</td></tr>${g.rows.map((r) => `<tr>${r.map((c, i) => `<td${i === 0 ? ' class="t"' : ''}>${e(c)}</td>`).join('')}</tr>`).join('')}</tbody>`).join('')}</table>`
    : '<p class="none">No readings were recorded in this period.</p>';
  const root = mode === 'file' ? '1.43vw' : '8.5pt';
  const gap = mode === 'file' ? '5.7%' : '12mm';
  const frame = `@page{size:A4;margin:0}.frame{width:100%;border-collapse:collapse;table-layout:fixed}.frame>thead>tr>td,.frame>tfoot>tr>td,.frame>tbody>tr>td{padding:0;border:0}.frame>tbody>tr{break-inside:auto;page-break-inside:auto}.frame td.pad{padding:0 ${gap}}.sp{${mode === 'file' ? 'padding-top:5.7%' : 'height:12mm'}}tfoot{display:table-footer-group}`;
  const page = mode !== 'preview' ? frame : '@page{size:A4;margin:12mm}@media screen{html{background:#e9eaf0}body{padding:10px 0}.paper{width:210mm;min-height:297mm;margin:0 auto;background:#fff;padding:12mm;box-shadow:0 2px 14px rgba(23,26,36,.18)}}';
  const fit = mode === 'preview' ? `<script>(function(){var p=document.querySelector('.paper');function f(){p.style.zoom=Math.min(1,(document.documentElement.clientWidth-16)/p.offsetWidth)}f();addEventListener('resize',f)})()</script>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Health report, ${e(p.fullName)}</title><style>
${page}*{box-sizing:border-box}html{font-size:${root}}body{margin:0;font:1em/1.45 -apple-system,'Segoe UI',Roboto,'Noto Sans','Noto Sans Devanagari',Helvetica,Arial,sans-serif;color:#171A24;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.top{display:flex;justify-content:space-between;align-items:center;border-bottom:.26em solid #8B7CFF;padding-bottom:.7em;margin-bottom:1em}.brand{font-weight:800;font-size:1.7em;letter-spacing:-.03em}.top span{color:#565c6e}
h1{font-size:1.8em;margin:0 0 .4em;letter-spacing:-.02em}h2{font-size:1.2em;margin:1.4em 0 .5em;color:#4f3fc4}
.meta{display:grid;grid-template-columns:repeat(3,1fr);gap:.6em 1.2em;background:#f4f3ff;border-radius:.7em;padding:.9em 1em}.meta b{display:block;font-size:.75em;font-weight:600;color:#565c6e;text-transform:uppercase;letter-spacing:.04em}
table{width:100%;border-collapse:collapse;table-layout:fixed}th{text-align:left;font-size:.8em;color:#565c6e;font-weight:600;padding:.5em .45em;border-bottom:.15em solid #cfd2de;overflow-wrap:anywhere}td{padding:.45em;border-bottom:.08em solid #e9ebf2;vertical-align:top;overflow-wrap:anywhere}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}
.sum th:first-child,.sum td:first-child{width:42%}.sum td:not(:first-child),.sum th:not(:first-child){text-align:right}.log td.t{font-weight:600}tr.day td{background:#efedff;color:#4f3fc4;font-weight:700;border:0}
.charts{display:grid;grid-template-columns:1fr 1fr;gap:1em}figure{margin:0;border:.08em solid #e2e4ec;border-radius:.7em;padding:.7em .9em;break-inside:avoid;page-break-inside:avoid}figcaption span,small{color:#565c6e}figure svg{width:100%;height:auto;display:block;margin:.4em 0}svg text{font-size:9px;fill:#565c6e}
.note{margin-top:1.6em;color:#565c6e;font-size:.8em}.none{color:#565c6e}
</style></head><body>${mode === 'preview' ? '<div class="paper">' : '<table class="frame"><thead><tr><td><div class="sp"></div></td></tr></thead><tfoot><tr><td><div class="sp"></div></td></tr></tfoot><tbody><tr><td class="pad">'}
<div class="top"><span class="brand">trivitha</span><span>Health report</span></div>
<h1>${e(p.fullName)}</h1>
<div class="meta"><div><b>Relationship</b>${e(p.relationship)}</div><div><b>Gender</b>${e(p.gender)}</div><div><b>Date of birth</b>${e(p.dateOfBirth)} (${p.age} years)</div><div><b>Height</b>${p.heightCm ? `${e(p.heightCm)} cm` : NA}</div><div><b>Period</b>${e(rep.periodLabel)}</div><div><b>Readings</b>${rep.count}</div></div>
<h2>Summary</h2>${rep.summary.length ? `<table class="sum"><thead><tr><th>Measurement</th><th>Readings</th><th>Latest</th><th>Lowest</th><th>Highest</th><th>Average</th></tr></thead><tbody>${rep.summary.map((x) => `<tr><td>${e(x.label)}</td><td>${x.count}</td><td>${e(x.latest)}</td><td>${e(x.lowest)}</td><td>${e(x.highest)}</td><td>${e(x.average)}</td></tr>`).join('')}</tbody></table>` : '<p class="none">No measurements to summarise.</p>'}
${rep.charts.length ? `<h2>Trends</h2><div class="charts">${rep.charts.map(chart).join('')}</div>` : ''}
<h2>Readings</h2>${table}
<p class="note">Generated by Trivitha on ${e(rep.generatedAt)}. This report lists recorded measurements. It is not a diagnosis and does not replace medical advice.</p>
${mode === 'preview' ? '</div>' : '</td></tr></tbody></table>'}${fit}</body></html>`;
}
