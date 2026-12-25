import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Alert, FlatList, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GENDERS, RELATIONSHIPS, ageFromDob, initialOf, profileFromRow, profileSchema, profileToRow, type HealthProfile } from '@trivitha/shared';
import { Button, Card, ErrorText, Field, Muted, Title } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useProfiles } from '@/lib/profiles';
import { useSession } from '@/lib/session';
import { colors } from '@/lib/theme';

const empty = { fullName: '', dateOfBirth: '', gender: '', relationship: '', height: '' };

export default function People() {
  const router = useRouter();
  const { session, signOut } = useSession();
  const { reload: refreshAll, outbox, sharedBy, roles } = useProfiles();
  const [profiles, setProfiles] = useState<HealthProfile[]>([]);
  const [form, setForm] = useState<(typeof empty & { id?: string }) | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase.from('health_profiles').select('*').order('created_at');
    setProfiles((data ?? []).map(profileFromRow));
    refreshAll();
  }, [refreshAll]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function save() {
    if (!form || !session) return;
    if (!form.gender) return setError('Choose a gender');
    if (!form.relationship) return setError('Choose a relationship');
    const parsed = profileSchema.safeParse({ fullName: form.fullName, dateOfBirth: form.dateOfBirth, gender: form.gender, relationship: form.relationship, heightCm: form.height.trim() === '' ? null : Number(form.height) });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    const row = profileToRow(parsed.data);
    const { error: e } = form.id
      ? await supabase.from('health_profiles').update(row).eq('id', form.id)
      : await supabase.from('health_profiles').insert({ ...row, owner_id: session.user.id });
    if (e) return setError('Could not save. Please try again.');
    setForm(null);
    setError('');
    load();
  }

  const archive = async (p: HealthProfile) => {
    await supabase.from('health_profiles').update({ archived_at: p.archivedAt ? null : new Date().toISOString() }).eq('id', p.id);
    load();
  };
  const remove = (p: HealthProfile) =>
    Alert.alert(`Delete ${p.fullName}?`, 'This also deletes all their readings and cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await supabase.from('health_profiles').delete().eq('id', p.id); load(); } },
    ]);

  const choice = (label: string, options: readonly string[], value: string, pick: (v: string) => void) => (
    <View style={{ gap: 5 }}>
      <Text style={{ fontSize: 13, fontWeight: '500', color: colors.ink }}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => (
          <Button key={o} title={o} kind={o === value ? 'primary' : 'plain'} onPress={() => pick(o)} />
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={form ? [] : profiles}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: 20, gap: 14 }}
        ListHeaderComponent={
          <View style={{ gap: 14 }}>
            <Title>People</Title>
            {form ? (
              <Card>
                <Field label="Full name" value={form.fullName} onChangeText={(v) => setForm({ ...form, fullName: v })} autoCapitalize="words" />
                <Field label="Date of birth (YYYY-MM-DD)" value={form.dateOfBirth} onChangeText={(v) => setForm({ ...form, dateOfBirth: v })} keyboardType="numbers-and-punctuation" />
                {choice('Gender', GENDERS, form.gender, (v) => setForm({ ...form, gender: v }))}
                {choice('Relationship', RELATIONSHIPS, form.relationship, (v) => setForm({ ...form, relationship: v }))}
                <Field label="Height in cm (optional)" value={form.height} onChangeText={(v) => setForm({ ...form, height: v })} keyboardType="decimal-pad" />
                {error ? <ErrorText>{error}</ErrorText> : null}
                <Button title={form.id ? 'Save profile' : 'Add profile'} onPress={save} />
                <Button title="Cancel" kind="plain" onPress={() => { setForm(null); setError(''); }} />
              </Card>
            ) : (
              <Button title="Add profile" onPress={() => setForm(empty)} />
            )}
          </View>
        }
        ListFooterComponent={form ? undefined : (
          <View style={{ gap: 10, marginTop: 24 }}>
            <Button title="Family sharing" kind="plain" onPress={() => router.navigate('/sharing')} />
            <Muted>To open quickly, Trivitha keeps the last data you viewed on this phone for up to 7 days. It is removed when you log out.</Muted>
            <Button title="Log out" kind="plain" onPress={() => (outbox.length
              ? Alert.alert('Log out with unsent readings?', `${outbox.length} reading(s) are not saved to your account yet. Logging out deletes them.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Log out', style: 'destructive', onPress: signOut }])
              : signOut())} />
          </View>
        )}
        ListEmptyComponent={form ? undefined : <Muted>No profiles yet. Add yourself first, then family members.</Muted>}
        renderItem={({ item: p }) => (
          <Card>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', opacity: p.archivedAt ? 0.6 : 1 }}>
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: colors.violetText, fontWeight: '700' }}>{initialOf(p.fullName)}</Text>
              </View>
              <View>
                <Text style={{ fontWeight: '700', color: colors.ink }}>{p.fullName}</Text>
                <Muted>{`${p.relationship}, ${ageFromDob(p.dateOfBirth)} years${p.archivedAt ? ', archived' : ''}`}</Muted>
              </View>
            </View>
            {p.ownerId !== session?.user.id ? <Muted>{`Shared by ${sharedBy[p.id] ?? 'someone'}, ${roles[p.id] ?? 'viewer'}. Manage it under Family sharing.`}</Muted> : (
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Button title="Edit" kind="plain" onPress={() => setForm({ id: p.id, fullName: p.fullName, dateOfBirth: p.dateOfBirth, gender: p.gender, relationship: p.relationship, height: p.heightCm?.toString() ?? '' })} />
              <Button title={p.archivedAt ? 'Restore' : 'Archive'} kind="plain" onPress={() => archive(p)} />
              <Button title="Delete" kind="danger" onPress={() => remove(p)} />
            </View>)}
          </Card>
        )}
      />
    </SafeAreaView>
  );
}
