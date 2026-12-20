import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { buildReport, filterReadings, periodLabel, type RangeKey } from '@trivitha/shared';
import { Button, Card, Chip, ErrorText, Muted, Title } from '@/components/ui';
import { ProfileRail } from '@/components/vitals';
import { useReadings } from '@/hooks/use-readings';
import { exportReport, type ExportKind } from '@/lib/export';
import { useProfiles } from '@/lib/profiles';
import { colors } from '@/lib/theme';

const RANGES: [RangeKey, string][] = [['today', 'Today'], ['7d', '7 days'], ['30d', '30 days'], ['month', 'This month'], ['all', 'All']];

export default function Reports() {
  const { active, unit, tz } = useProfiles();
  const { rows } = useReadings();
  const [range, setRange] = useState<RangeKey>('30d');
  const [busy, setBusy] = useState<ExportKind | null>(null);
  const [error, setError] = useState('');

  const report = useMemo(() => {
    if (!active) return null;
    const filtered = filterReadings(rows, { range }, tz, unit);
    return buildReport({
      profile: { fullName: active.fullName, relationship: active.relationship, gender: active.gender, dateOfBirth: active.dateOfBirth, heightCm: active.heightCm },
      rows: filtered, periodLabel: periodLabel(range, undefined, undefined, filtered, tz), unit, tz,
    });
  }, [active, rows, range, tz, unit]);

  async function go(kind: ExportKind) {
    if (!report) return;
    setBusy(kind);
    setError('');
    try { await exportReport(kind, report); } catch (e) { setError(e instanceof Error ? e.message : 'Could not create the file'); }
    setBusy(null);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
        <ProfileRail />
        <Title>Health report</Title>
        {!report ? <Muted>Add a profile first, then you can record readings.</Muted> : (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{RANGES.map(([k, l]) => <Chip key={k} label={l} on={range === k} onPress={() => setRange(k)} />)}</View>
            <Card>
              <Text style={{ fontWeight: '700', color: colors.ink }}>{report.profile.fullName}</Text>
              <Muted>{report.periodLabel}</Muted>
              <Muted>{`${report.count} ${report.count === 1 ? 'reading' : 'readings'}`}</Muted>
            </Card>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {([['pdf', 'PDF'], ['xlsx', 'Excel'], ['csv', 'CSV']] as const).map(([k, l]) => (
                <View key={k} style={{ flex: 1 }}><Button title={busy === k ? '…' : l} kind="plain" disabled={report.count === 0 || busy !== null} onPress={() => go(k)} /></View>
              ))}
            </View>
            {report.count === 0 && <Muted>No readings in this period, so there is nothing to export.</Muted>}
            {error ? <ErrorText>{error}</ErrorText> : null}
            <Muted>The PDF has a summary, trend charts and every reading. Excel and CSV list every reading, with NA for missing values. After the file is made you can save it, email it or print it.</Muted>
            {report.summary.length > 0 && (
              <Card>
                <Text style={{ fontWeight: '700', color: colors.ink }}>Summary</Text>
                {report.summary.map((s) => (
                  <View key={s.label} style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 }}>
                    <Text style={{ color: colors.ink }}>{s.label}</Text>
                    <Muted>{`${s.count} readings. Latest ${s.latest}, lowest ${s.lowest}, highest ${s.highest}, average ${s.average}`}</Muted>
                  </View>
                ))}
              </Card>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
