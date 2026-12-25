import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { VITALS, type ChartSpec, dateTimeLabel, deltaOf, seriesOf, textOf, timeLabel, unitOf, valueOf, type Reading, type TempUnit, type VitalKey } from '@trivitha/shared';
import { useProfiles } from '@/lib/profiles';
import { colors } from '@/lib/theme';
import { Muted } from './ui';

export const ICONS: Record<VitalKey, keyof typeof Ionicons.glyphMap> = {
  bp: 'heart-outline', sugar: 'water-outline', spo2: 'speedometer-outline', pulse: 'pulse-outline', temperature: 'thermometer-outline', weight: 'scale-outline',
};

export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <View style={{ width: 84, height: 32 }} />;
  const lo = Math.min(...values), span = Math.max(...values) - lo || 1;
  const pts = values.map((v, i) => `${2 + (i * 80) / (values.length - 1)},${2 + 28 - ((v - lo) / span) * 28}`).join(' ');
  return <Svg width={84} height={32}><Polyline points={pts} fill="none" stroke={colors.violet} strokeWidth={2} strokeLinejoin="round" /></Svg>;
}

export function ProfileRail() {
  const { profiles, active, setActive } = useProfiles();
  return (
    <View style={{ flexDirection: 'row', gap: 14, paddingVertical: 4 }}>
      {profiles.map((p) => {
        const on = p.id === active?.id;
        return (
          <Pressable key={p.id} onPress={() => setActive(p.id)} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ alignItems: 'center', width: 64 }}>
            <View style={[s.av, on && { backgroundColor: colors.violet, borderWidth: 3, borderColor: colors.bg }]}>
              <Text style={{ fontWeight: '700', color: on ? colors.ink : colors.violetText }}>{p.fullName[0]?.toUpperCase()}</Text>
            </View>
            <Text numberOfLines={1} style={{ fontSize: 12, marginTop: 4, color: on ? colors.ink : colors.muted, fontWeight: on ? '700' : '400' }}>{p.fullName.split(' ')[0]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function VitalList({ rows, unit, tz }: { rows: Reading[]; unit: TempUnit; tz: string }) {
  return (
    <View style={s.vit}>
      {VITALS.map((v, i) => {
        const series = seriesOf(rows, v.key);
        const latest = series[0];
        const text = latest ? textOf(latest, v.key, unit) : null;
        const delta = deltaOf(rows, v.key, unit);
        return (
          <View key={v.key} style={[s.row, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name={ICONS[v.key]} size={16} color={colors.violetText} />
                <Text style={{ fontWeight: '600', color: colors.ink }}>{v.label}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                <Text style={s.big}>{text ?? 'NA'}</Text>
                {text && <Muted>{unitOf(v.key, unit)}</Muted>}
                {delta && <Text style={s.delta}>{delta}</Text>}
              </View>
              <Muted>{latest ? dateTimeLabel(latest.recordedAt, tz) : 'Not recorded yet'}</Muted>
            </View>
            <Sparkline values={series.slice(0, 8).reverse().map((r) => valueOf(r, v.key, unit) ?? 0)} />
          </View>
        );
      })}
    </View>
  );
}

export function ReadingRow({ r, unit, tz, withDate, onEdit, onDelete }: { r: Reading; unit: TempUnit; tz: string; withDate?: boolean; onEdit?: () => void; onDelete?: () => void }) {
  const cell = (label: string, k: VitalKey, extra?: string | null) => {
    const v = textOf(r, k, unit);
    if (v == null && k !== 'bp' && k !== 'sugar' && k !== 'spo2') return null;
    return (
      <View style={{ width: '33%', paddingBottom: 8 }}>
        <Muted>{label}</Muted>
        <Text style={{ color: colors.ink }}>{v ?? 'NA'}{extra ? <Text style={{ color: colors.muted, fontSize: 12 }}> {extra}</Text> : null}</Text>
      </View>
    );
  };
  return (
    <View style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line }}>
      <Text style={{ fontWeight: '700', color: colors.ink, marginBottom: 6 }}>{withDate ? dateTimeLabel(r.recordedAt, tz) : timeLabel(r.recordedAt, tz)}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cell('BP mmHg', 'bp')}{cell('Sugar mg/dL', 'sugar', r.sugarContext)}{cell('SpO₂ %', 'spo2')}{cell('Pulse BPM', 'pulse')}{cell(`Temp °${unit}`, 'temperature')}{cell('Weight kg', 'weight')}
      </View>
      {r.note ? <Text style={{ color: colors.ink, marginBottom: 6 }}>{r.note}</Text> : null}
      {(onEdit || onDelete) && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {onEdit && <Pressable accessibilityRole="button" accessibilityLabel="Edit reading" onPress={onEdit} style={s.icon}><Ionicons name="create-outline" size={20} color={colors.ink} /></Pressable>}
          {onDelete && <Pressable accessibilityRole="button" accessibilityLabel="Delete reading" onPress={onDelete} style={s.icon}><Ionicons name="trash-outline" size={20} color={colors.ink} /></Pressable>}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  av: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  vit: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 8 },
  big: { fontSize: 30, fontWeight: '700', letterSpacing: -0.5, color: colors.ink },
  delta: { fontSize: 12, backgroundColor: colors.tint, color: colors.violetText, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden' },
  icon: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
});

export function TrendChart({ spec, footer }: { spec: ChartSpec; footer?: string }) {
  const all = spec.lines.flatMap((l) => l.points);
  if (!all.length) return null;
  const lo = Math.floor(Math.min(...all.map((p) => p.v)) - 3), hi = Math.ceil(Math.max(...all.map((p) => p.v)) + 3);
  const t0 = Math.min(...all.map((p) => p.t)), t1 = Math.max(...all.map((p) => p.t));
  const X = (t: number) => (t1 === t0 ? 162 : 30 + ((t - t0) / (t1 - t0)) * 264), Y = (v: number) => 110 - ((v - lo) / (hi - lo)) * 100;
  const day = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return (
    <View style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 16, gap: 4 }}>
      <Text style={{ fontWeight: '700', color: colors.ink }}>{spec.title} <Text style={{ fontWeight: '400', color: colors.muted, fontSize: 13 }}>{spec.unit}</Text></Text>
      <View style={{ aspectRatio: 300 / 130 }} accessible accessibilityLabel={`${spec.title} trend chart`}>
        <Svg width="100%" height="100%" viewBox="0 0 300 130">
          {[lo, Math.round((lo + hi) / 2), hi].map((v) => (
            <G key={v}><Line x1={30} x2={294} y1={Y(v)} y2={Y(v)} stroke={colors.line} /><SvgText x={0} y={Y(v) + 3} fontSize={9} fill={colors.muted}>{String(v)}</SvgText></G>
          ))}
          {spec.lines.map((l) => (
            <G key={l.name}>
              <Polyline points={l.points.map((p) => `${X(p.t)},${Y(p.v)}`).join(' ')} fill="none" stroke={l.color} strokeWidth={2} strokeLinejoin="round" />
              {l.points.map((p, i) => <Circle key={i} cx={X(p.t)} cy={Y(p.v)} r={i === l.points.length - 1 ? 4 : 2} fill={l.color} />)}
            </G>
          ))}
          <SvgText x={30} y={128} fontSize={9} fill={colors.muted}>{day(t0)}</SvgText>
          <SvgText x={294} y={128} fontSize={9} fill={colors.muted} textAnchor="end">{day(t1)}</SvgText>
        </Svg>
      </View>
      <Muted>{`${Math.max(...spec.lines.map((l) => l.points.length))} readings${spec.lines.length > 1 ? '. Purple is systolic, green is diastolic' : ''}`}</Muted>
      {footer ? <Muted>{footer}</Muted> : null}
    </View>
  );
}

/** "Updated 2:14 pm", "Updating…" or "Offline. Showing data from…", so old data is never mistaken for new. */
export function Freshness({ status }: { status: { updatedAt: number; fetching: boolean; failed: boolean } }) {
  const { tz } = useProfiles();
  if (!status.updatedAt) return status.failed ? <Text style={{ color: colors.bad, fontSize: 12 }}>Could not load. Check your connection.</Text> : null;
  const when = dateTimeLabel(new Date(status.updatedAt).toISOString(), tz);
  if (status.failed) return <Text style={{ color: colors.bad, fontSize: 12 }} accessibilityRole="alert">{`Offline. Showing data from ${when}`}</Text>;
  return <Text style={{ color: colors.muted, fontSize: 12 }}>{status.fetching ? 'Updating…' : `Updated ${when}`}</Text>;
}

export function OutboxBanner() {
  const { outbox, retryOutbox, discardPending } = useProfiles();
  if (!outbox.length) return null;
  return (
    <View accessibilityRole="alert" style={{ borderWidth: 1, borderColor: colors.bad, borderRadius: 14, padding: 14, gap: 8, backgroundColor: colors.card }}>
      <Text style={{ fontWeight: '700', color: colors.ink }}>{outbox.length === 1 ? '1 reading is not saved yet' : `${outbox.length} readings are not saved yet`}</Text>
      <Muted>They are kept on this phone and sent automatically when you are back online.</Muted>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable accessibilityRole="button" onPress={retryOutbox} style={s.icon}><Text>Send</Text></Pressable>
        {outbox.length === 1 && <Pressable accessibilityRole="button" onPress={() => discardPending(outbox[0].id)} style={s.icon}><Text>Discard</Text></Pressable>}
      </View>
    </View>
  );
}

export function InviteBanner({ onPress }: { onPress: () => void }) {
  const { incoming } = useProfiles();
  if (!incoming.length) return null;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ borderWidth: 1, borderColor: colors.violet, borderRadius: 14, padding: 14, gap: 4, backgroundColor: colors.card }}>
      <Text style={{ fontWeight: '700', color: colors.ink }}>{incoming.length === 1 ? `${incoming[0].invitedByName} invited you to ${incoming[0].profileName ?? 'all their profiles'}` : `You have ${incoming.length} invitations`}</Text>
      <Text style={{ color: colors.violetText }}>Review invitation</Text>
    </Pressable>
  );
}
