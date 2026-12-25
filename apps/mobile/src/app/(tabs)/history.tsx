import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, SectionList, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { VITALS, countLabel, filterReadings, groupByDay, type RangeKey, type VitalKey } from '@trivitha/shared';
import { Muted, Title } from '@/components/ui';
import { Freshness, OutboxBanner, ProfileRail, ReadingRow } from '@/components/vitals';
import { useReadings } from '@/hooks/use-readings';
import { useProfiles } from '@/lib/profiles';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

const RANGES: [RangeKey, string][] = [['today', 'Today'], ['7d', '7 days'], ['30d', '30 days'], ['month', 'This month'], ['all', 'All']];

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center', backgroundColor: on ? colors.tint : 'transparent' }}>
      <Text style={{ color: on ? colors.violetText : colors.muted, fontWeight: on ? '700' : '400' }}>{label}</Text>
    </Pressable>
  );
}

export default function History() {
  const router = useRouter();
  const { unit, tz, canWriteActive } = useProfiles();
  const { rows, reload, status } = useReadings();
  const [range, setRange] = useState<RangeKey>('30d');
  const [vital, setVital] = useState<VitalKey | ''>('');
  const [q, setQ] = useState('');
  const [asc, setAsc] = useState(false);

  const filtered = useMemo(() => filterReadings(rows, { range, vital, q, asc }, tz, unit), [rows, range, vital, q, asc, tz, unit]);
  const sections = useMemo(() => groupByDay(filtered, tz).map((g) => ({ title: `${g.label}, ${countLabel(g.items.length)}`, data: g.items })), [filtered, tz]);

  const remove = (id: string) =>
    Alert.alert('Delete this reading?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await supabase.from('readings').delete().eq('id', id); reload(); } },
    ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SectionList
        sections={sections}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ padding: 20 }}
        stickySectionHeadersEnabled={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 8 }}>
            <OutboxBanner />
            <ProfileRail />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Title>History</Title>
              <Pressable accessibilityRole="button" accessibilityLabel={asc ? 'Oldest first' : 'Newest first'} onPress={() => setAsc(!asc)} style={{ width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: asc ? colors.tint : colors.card }}>
                <Ionicons name="swap-vertical" size={20} color={asc ? colors.violetText : colors.ink} />
              </Pressable>
            </View>
            <TextInput accessibilityLabel="Search history" placeholder="Search date, value or note" placeholderTextColor={colors.muted} value={q} onChangeText={setQ} autoCapitalize="none" style={{ minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 14, fontSize: 16, color: colors.ink, backgroundColor: colors.card }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{RANGES.map(([k, l]) => <Chip key={k} label={l} on={range === k} onPress={() => setRange(k)} />)}</View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              <Chip label="All vitals" on={vital === ''} onPress={() => setVital('')} />
              {VITALS.map((v) => <Chip key={v.key} label={v.short} on={vital === v.key} onPress={() => setVital(v.key)} />)}
            </View>
            <Freshness status={status} />
            <Muted>{`${filtered.length} shown, ${asc ? 'oldest' : 'newest'} first`}</Muted>
          </View>
        }
        renderSectionHeader={({ section }) => <Text style={{ fontWeight: '700', fontSize: 13, color: colors.violetText, marginTop: 14, marginBottom: 2 }}>{section.title}</Text>}
        renderItem={({ item }) => <ReadingRow r={item} unit={unit} tz={tz} onEdit={canWriteActive ? () => router.navigate({ pathname: '/add', params: { id: item.id } }) : undefined} onDelete={canWriteActive ? () => remove(item.id) : undefined} />}
        ListEmptyComponent={<Muted>No readings found. Add one or widen the filters.</Muted>}
      />
    </SafeAreaView>
  );
}
