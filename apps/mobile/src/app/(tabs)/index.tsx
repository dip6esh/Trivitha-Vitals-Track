import { useRouter } from 'expo-router';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ageFromDob } from '@trivitha/shared';
import { Button, Muted, Title } from '@/components/ui';
import { Freshness, InviteBanner, OutboxBanner, ProfileRail, ReadingRow, VitalList } from '@/components/vitals';
import { useReadings } from '@/hooks/use-readings';
import { useProfiles } from '@/lib/profiles';
import { colors } from '@/lib/theme';

export default function Home() {
  const router = useRouter();
  const { active, unit, tz, canWriteActive } = useProfiles();
  const { rows, reload, status } = useReadings();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
        <InviteBanner onPress={() => router.navigate('/sharing')} />
        {!active ? (
          <View style={{ gap: 12 }}>
            <Title>Welcome</Title>
            <Muted>Add a profile first, then you can record readings.</Muted>
            <Button title="Add profile" onPress={() => router.navigate('/people')} />
          </View>
        ) : (
          <>
            <OutboxBanner />
            <ProfileRail />
            <View>
              <Title>{active.fullName}</Title>
              <Muted>{`${active.relationship}, ${ageFromDob(active.dateOfBirth)} years${active.heightCm ? `, ${active.heightCm} cm` : ''}. ${rows.length} entries`}</Muted>
            </View>
            <Freshness status={status} />
            {canWriteActive && <Button title="Add reading" onPress={() => router.navigate('/add')} />}
            <Button title="View trends" kind="plain" onPress={() => router.navigate('/analytics')} />
            <VitalList rows={rows} unit={unit} tz={tz} />
            <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>Recent readings</Text>
            {rows.slice(0, 4).map((r) => <ReadingRow key={r.id} r={r} unit={unit} tz={tz} withDate />)}
            {rows.length === 0 && <Muted>No readings yet. Tap Add reading to record the first one.</Muted>}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
