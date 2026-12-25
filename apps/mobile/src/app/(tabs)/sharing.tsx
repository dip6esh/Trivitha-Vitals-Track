import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SHARE_ROLES, inviteSchema, type AccessEntry, type ShareRole } from '@trivitha/shared';
import { Button, Card, Chip, ErrorText, Field, Muted, Title } from '@/components/ui';
import { fetchSharing, invite, removeAccess, respond, revokeInvitation, setRole, type Result, type Sharing } from '@/lib/sharing';
import { useProfiles } from '@/lib/profiles';
import { useSession } from '@/lib/session';
import { colors } from '@/lib/theme';

const roleLabel = (r: ShareRole) => SHARE_ROLES.find((x) => x.value === r)!.label;
const roleHelp = (r: ShareRole) => SHARE_ROLES.find((x) => x.value === r)!.help.toLowerCase();

export default function SharingScreen() {
  const { session } = useSession();
  const uid = session!.user.id;
  const { profiles, incoming, email: myEmail, reload } = useProfiles();
  const [data, setData] = useState<Sharing | null>(null);
  const [open, setOpen] = useState(false);
  const [mail, setMail] = useState('');
  const [share, setShare] = useState<string>('all');
  const [role, setRoleState] = useState<ShareRole>('viewer');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const owned = profiles.filter((p) => p.ownerId === uid);
  const nameOf = (id: string | null) => profiles.find((p) => p.id === id)?.fullName ?? 'A profile';

  const load = useCallback(async () => { try { setData(await fetchSharing(uid)); } catch { /* offline: keep what is shown */ } }, [uid]);
  useFocusEffect(useCallback(() => { reload(); load(); }, [reload, load]));

  async function run(fn: () => Promise<Result>, alsoProfiles = false) {
    setBusy(true); setError(''); setInfo('');
    const r = await fn();
    setBusy(false);
    if (!r.ok) setError(r.message);
    await load(); if (alsoProfiles) await reload();
    return r.ok;
  }
  async function send() {
    const parsed = inviteSchema.safeParse({ email: mail, role, profileId: share === 'all' ? null : share });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    if (parsed.data.email === myEmail) return setError('You cannot invite yourself');
    if (await run(() => invite(parsed.data.profileId, parsed.data.email, parsed.data.role))) {
      setMail(''); setOpen(false);
      setInfo(`Invitation sent to ${parsed.data.email}. Trivitha does not send emails yet, so ask them to log in with this address and accept it.`);
    }
  }
  const confirm = (title: string, text: string, action: string, fn: () => Promise<Result>, alsoProfiles = false) =>
    Alert.alert(title, text, [{ text: 'Cancel', style: 'cancel' }, { text: action, style: 'destructive', onPress: () => { run(fn, alsoProfiles); } }]);

  const roleChips = (value: ShareRole, pick: (r: ShareRole) => void) => (
    <View style={{ flexDirection: 'row' }}>{SHARE_ROLES.map((r) => <Chip key={r.value} label={r.label} on={value === r.value} onPress={() => pick(r.value)} />)}</View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
        <Title>Family sharing</Title>
        <Muted>Viewers can see readings, history and reports. Editors can also add and change readings. Only you can change profile details, share onward or delete a profile. People must accept before they see anything, and you can remove access at any time.</Muted>
        {info ? <Card><Text style={{ color: colors.ink }}>{info}</Text></Card> : null}
        {error ? <ErrorText>{error}</ErrorText> : null}

        {incoming.length > 0 && (
          <>
            <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>Invitations for you</Text>
            {incoming.map((i) => (
              <Card key={i.id}>
                <Text style={{ color: colors.ink }}><Text style={{ fontWeight: '700' }}>{i.invitedByName}</Text>{` invites you to ${i.profileName ?? 'all their profiles'}`}</Text>
                <Muted>{`${roleLabel(i.role)}: ${roleHelp(i.role)}`}</Muted>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}><Button title="Decline" kind="plain" disabled={busy} onPress={() => run(() => respond(i.id, false), true)} /></View>
                  <View style={{ flex: 1 }}><Button title="Accept" disabled={busy} onPress={() => run(() => respond(i.id, true), true)} /></View>
                </View>
              </Card>
            ))}
          </>
        )}

        {owned.length > 0 && (open ? (
          <Card>
            <Text style={{ fontWeight: '700', color: colors.ink }}>Invite someone</Text>
            <Field label="Their email address" value={mail} onChangeText={setMail} keyboardType="email-address" autoComplete="off" />
            <Muted>Share</Muted>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {owned.map((p) => <Chip key={p.id} label={p.fullName.split(' ')[0]} on={share === p.id} onPress={() => setShare(p.id)} />)}
              <Chip label="All my profiles" on={share === 'all'} onPress={() => setShare('all')} />
            </View>
            <Muted>Role</Muted>
            {roleChips(role, setRoleState)}
            <Muted>{roleHelp(role)}</Muted>
            <Button title={busy ? 'Sending…' : 'Send invitation'} disabled={busy} onPress={send} />
            <Button title="Cancel" kind="plain" onPress={() => { setOpen(false); setError(''); }} />
          </Card>
        ) : <Button title="Invite someone" onPress={() => { setOpen(true); setError(''); setInfo(''); }} />)}

        <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>People with access to my profiles</Text>
        {data?.owned.map((a: AccessEntry) => (
          <Card key={`${a.kind}-${a.profileId ?? a.ownerId}-${a.userId}`}>
            <Text style={{ color: colors.ink, fontWeight: '600' }}>{a.email ?? 'A family member'}</Text>
            <Muted>{a.kind === 'workspace' ? 'All my profiles' : nameOf(a.profileId)}</Muted>
            {roleChips(a.role, (r) => run(() => setRole(a, r)))}
            <Button title="Remove access" kind="danger" disabled={busy} onPress={() => confirm('Remove access?', `${a.email ?? 'This person'} will no longer see ${a.kind === 'workspace' ? 'your profiles' : nameOf(a.profileId)}.`, 'Remove', () => removeAccess(a))} />
          </Card>
        ))}
        {data?.sent.map((i) => (
          <Card key={i.id}>
            <Text style={{ color: colors.ink, fontWeight: '600' }}>{i.email}</Text>
            <Muted>{`${i.profileName ?? 'All my profiles'}, ${roleLabel(i.role)}. Waiting for them to accept`}</Muted>
            <Button title="Cancel invitation" kind="plain" disabled={busy} onPress={() => run(() => revokeInvitation(i.id))} />
          </Card>
        ))}
        {data && data.owned.length + data.sent.length === 0 && <Muted>Nobody has access yet.</Muted>}

        {!!data?.mine.length && (
          <>
            <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>Shared with me</Text>
            {data.mine.map((a) => (
              <Card key={`m${a.kind}-${a.profileId ?? a.ownerId}`}>
                <Text style={{ color: colors.ink, fontWeight: '600' }}>{a.kind === 'workspace' ? `All of ${a.sharedByName ?? 'their'}'s profiles` : nameOf(a.profileId)}</Text>
                <Muted>{`Shared by ${a.sharedByName ?? 'someone'}, ${roleLabel(a.role)}`}</Muted>
                <Button title="Leave" kind="danger" disabled={busy} onPress={() => confirm('Leave?', 'You will stop seeing this profile. The owner can invite you again.', 'Leave', () => removeAccess(a), true)} />
              </Card>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
