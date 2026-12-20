import type { ReactNode } from 'react';
import { VITALS, dateTimeLabel, deltaOf, seriesOf, showTemp, textOf, timeLabel, unitOf, valueOf, countLabel, type Reading, type TempUnit, type VitalKey } from '@trivitha/shared';
import { Icon } from './icons';

export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <span />;
  const lo = Math.min(...values), span = Math.max(...values) - lo || 1;
  const pts = values.map((v, i) => `${(i * 84) / (values.length - 1)},${32 - ((v - lo) / span) * 32}`).join(' ');
  return (
    <svg width="84" height="32" viewBox="-2 -2 88 36" aria-hidden="true">
      <polyline fill="none" stroke="var(--v)" strokeWidth="2" strokeLinejoin="round" points={pts} />
    </svg>
  );
}

export function VitalList({ rows, unit, tz }: { rows: Reading[]; unit: TempUnit; tz: string }) {
  return (
    <section className="vit">
      {VITALS.map((v) => {
        const s = seriesOf(rows, v.key);
        const latest = s[0];
        const text = latest ? textOf(latest, v.key, unit) : null;
        const delta = deltaOf(rows, v.key, unit);
        const spark = s.slice(0, 8).reverse().map((r) => valueOf(r, v.key, unit) ?? 0);
        return (
          <div className="v" key={v.key}>
            <div>
              <h2 className="vh"><Icon name={v.key} />{v.label}</h2>
              <div className="big">
                {text ?? 'NA'}
                {text && <span>{unitOf(v.key, unit)}</span>}
                {delta && <span className="dl" title="Change from the previous reading">{delta}</span>}
              </div>
              <div className="muted">{latest ? dateTimeLabel(latest.recordedAt, tz) : 'Not recorded yet'}</div>
            </div>
            <Sparkline values={spark} />
          </div>
        );
      })}
    </section>
  );
}

type Line = { points: { t: number; v: number; tip?: string }[]; color: string };
export function TrendChart({ title, unit, lines, footer }: { title: string; unit: string; lines: Line[]; footer?: string }) {
  const all = lines.flatMap((l) => l.points);
  if (!all.length) return null;
  const lo = Math.floor(Math.min(...all.map((p) => p.v)) - 3), hi = Math.ceil(Math.max(...all.map((p) => p.v)) + 3);
  const t0 = Math.min(...all.map((p) => p.t)), t1 = Math.max(...all.map((p) => p.t));
  const X = (t: number) => (t1 === t0 ? 162 : 30 + ((t - t0) / (t1 - t0)) * 264);
  const Y = (v: number) => 110 - ((v - lo) / (hi - lo)) * 100;
  const day = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return (
    <div className="card">
      <h2>{title} <span className="muted">{unit}</span></h2>
      <svg className="ch" viewBox="0 0 300 130" role="img" aria-label={`${title} trend`}>
        {[lo, Math.round((lo + hi) / 2), hi].map((v) => (
          <g key={v}><path d={`M30 ${Y(v)}H294`} stroke="var(--line)" /><text x="0" y={Y(v) + 3}>{v}</text></g>
        ))}
        {lines.map((l, j) => (
          <g key={j}>
            <polyline fill="none" stroke={l.color} strokeWidth="2" strokeLinejoin="round" points={l.points.map((p) => `${X(p.t)},${Y(p.v)}`).join(' ')} />
            {l.points.map((p, i) => (
              <circle key={i} cx={X(p.t)} cy={Y(p.v)} r={i === l.points.length - 1 ? 4 : 2} fill={l.color}><title>{p.tip ?? p.v}</title></circle>
            ))}
          </g>
        ))}
        <text x="30" y="128">{day(t0)}</text>
        <text x="294" y="128" textAnchor="end">{day(t1)}</text>
      </svg>
      <div className="muted">{countLabel(Math.max(...lines.map((l) => l.points.length)))}{lines.length > 1 ? '. Purple is systolic, green is diastolic' : ''}</div>
      {footer && <div className="muted">{footer}</div>}
    </div>
  );
}

export type Group = { key: string; label: string; items: Reading[] };
export function ReadingTable({ groups, unit, tz, actions, grouped = true }: { groups: Group[]; unit: TempUnit; tz: string; actions?: (r: Reading) => ReactNode; grouped?: boolean }) {
  const cols = actions ? 9 : 8;
  if (!groups.length) {
    return (
      <div className="card empty">
        <Icon name="pulse" />
        <p>No readings here yet</p>
      </div>
    );
  }
  const optional: [VitalKey, string][] = [['pulse', 'Pulse BPM'], ['temperature', `Temp °${unit}`], ['weight', 'Weight kg']];
  return (
    <div className="card scroll">
      <table>
        <thead>
          <tr><th>Date and time</th><th>Blood pressure</th><th>Sugar</th><th>SpO₂</th><th>Pulse</th><th>Temp</th><th>Weight</th><th>Notes</th>{actions && <th />}</tr>
        </thead>
        <tbody>
          {groups.flatMap((g) => [
            grouped ? <tr className="day" key={g.key}><td colSpan={cols}>{g.label}, {countLabel(g.items.length)}</td></tr> : null,
            ...g.items.map((r) => (
              <tr key={r.id}>
                <td>{grouped ? timeLabel(r.recordedAt, tz) : dateTimeLabel(r.recordedAt, tz)}</td>
                <td data-l="BP mmHg">{textOf(r, 'bp', unit) ?? 'NA'}</td>
                <td data-l="Sugar mg/dL">{r.sugar ?? 'NA'}{r.sugar != null && r.sugarContext && <> <span className="muted">{r.sugarContext}</span></>}</td>
                <td data-l="SpO₂ %">{r.spo2 ?? 'NA'}</td>
                {optional.map(([k, l]) => {
                  const v = textOf(r, k, unit);
                  return <td key={k} data-l={l} data-x={v == null ? '' : undefined}>{v ?? 'NA'}</td>;
                })}
                <td className="note">{r.note}</td>
                {actions && <td className="acts">{actions(r)}</td>}
              </tr>
            )),
          ])}
        </tbody>
      </table>
    </div>
  );
}
