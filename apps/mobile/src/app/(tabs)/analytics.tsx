import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { aggregate, chartSpecs, filterReadings, trendFooter, type Gran, type RangeKey } from '@trivitha/shared';
import { Chip, Muted, Title } from '@/components/ui';
import { Freshness, ProfileRail, TrendChart } from '@/components/vitals';
import { useReadings } from '@/hooks/use-readings';
import { useProfiles } from '@/lib/profiles';
import { colors } from '@/lib/theme';

const RANGES: [RangeKey, string][] = [['today', 'Today'], ['7d', '7 days'], ['30d', '30 days'], ['month', 'This month'], ['all', 'All']];
const GRANS: [Gran, string][] = [['each', 'Each reading'], ['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly']];
const DAYS: Partial<Record<RangeKey, number>> = { '7d': 7, '30d': 30 };

export default function Trends() {
  const { active, unit, tz } = useProfiles();
  const { rows, reload, status } = useReadings();
  const [range, setRange] = useState<RangeKey>('30d');
  const [gran, setGran] = useState<Gran>('each');
  const view = useMemo(() => {
    const now = filterReadings(rows, { range }, tz, unit);
    const days = DAYS[range];
    const before = days ? rows.filter((r) => { const t = new Date(r.recordedAt).getTime(), n = Date.now(); return t < n - days * 864e5 && t >= n - 2 * days * 864e5; }) : null;
    return { now, days, before, specs: chartSpecs(aggregate(now, gran, tz), unit) };
  }, [rows, range, gran, tz, unit]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
        <ProfileRail />
        <Title>Trends</Title>
        <Freshness status={status} />
        {!active ? <Muted>Add a profile first, then you can record readings.</Muted> : (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{RANGES.map(([k, l]) => <Chip key={k} label={l} on={range === k} onPress={() => setRange(k)} />)}</View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{GRANS.map(([k, l]) => <Chip key={k} label={l} on={gran === k} onPress={() => setGran(k)} />)}</View>
            <Muted>Charts show what was recorded and are not a diagnosis. Daily, weekly and monthly views show averages.</Muted>
            {view.specs.map((c) => <TrendChart key={c.key} spec={c} footer={trendFooter(c.key, view.now, view.before, unit, view.days)} />)}
            {view.specs.length === 0 && <Muted>No readings in this period. Add one or widen the dates.</Muted>}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
