import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { explainLoginError, isEmail, loginSchema } from '@trivitha/shared';
import { Button, ErrorText, Field, Muted, Title, s } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

export default function Login() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    const parsed = loginSchema.safeParse({ identifier, password });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    setError('');
    const { identifier: id, password: pw } = parsed.data;
    if (isEmail(id)) {
      const { error } = await supabase.auth.signInWithPassword({ email: id, password: pw });
      if (error) {
        setBusy(false);
        return setError(error.message === 'Email not confirmed' ? 'Confirm your email first, then log in' : 'Invalid login details');
      }
    } else {
      const { data, error } = await supabase.functions.invoke('login-with-username', { body: parsed.data });
      if (error || !data?.session) {
        setBusy(false);
        return setError(await explainLoginError(error));
      }
      await supabase.auth.setSession(data.session);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 18, flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
          <Text style={{ fontSize: 19, fontWeight: '700', color: colors.ink }}>trivitha</Text>
          <Title>Health records, made simpler.</Title>
          <Field label="Email or username" value={identifier} onChangeText={setIdentifier} autoComplete="username" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
          {error ? <ErrorText>{error}</ErrorText> : null}
          <Button title={busy ? 'Logging in…' : 'Log in'} onPress={submit} disabled={busy} />
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Muted>New here?</Muted>
            <Link href="/register" style={[s.muted, { color: colors.violetText }]}>Create an account</Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
