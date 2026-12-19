import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { registerSchema } from '@trivitha/shared';
import { Button, ErrorText, Field, Muted, Title, s } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

export default function Register() {
  const [f, setF] = useState({ fullName: '', username: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  async function submit() {
    const parsed = registerSchema.safeParse(f);
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    setError('');
    const { username, email, password, fullName } = parsed.data;
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { username, full_name: fullName ?? '' } } });
    setBusy(false);
    if (error) return setError(error.message.includes('Database error') ? 'That username is already taken' : error.message);
    if (!data.session) setNotice('Check your email to confirm your account, then log in.');
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 18 }} keyboardShouldPersistTaps="handled">
          <Text style={{ fontSize: 19, fontWeight: '700', color: colors.ink }}>trivitha</Text>
          <Title>Create your account</Title>
          <Field label="Full name (optional)" value={f.fullName} onChangeText={set('fullName')} autoCapitalize="words" autoComplete="name" />
          <Field label="Username (letters, numbers, underscores)" value={f.username} onChangeText={set('username')} autoComplete="off" />
          <Field label="Email" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoComplete="email" />
          <Field label="Password" value={f.password} onChangeText={set('password')} secureTextEntry autoComplete="new-password" />
          {error ? <ErrorText>{error}</ErrorText> : null}
          {notice ? <Text style={{ color: '#2b9c7b' }}>{notice}</Text> : null}
          <Button title={busy ? 'Creating…' : 'Create account'} onPress={submit} disabled={busy} />
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Muted>Already registered?</Muted>
            <Link href="/login" style={[s.muted, { color: colors.violetText }]}>Log in</Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
