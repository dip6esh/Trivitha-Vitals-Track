import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SUGAR_CONTEXTS, dateTimeLabel, parseReadingForm, readingFromRow, readingToRow, showTemp, type ReadingForm } from '@trivitha/shared';
import { Button, ErrorText, Muted, Title } from '@/components/ui';
import { ICONS, ProfileRail } from '@/components/vitals';
import * as Crypto from 'expo-crypto';
import { readCache, writeCache, isNetworkError } from '@/lib/cache';
import { useProfiles } from '@/lib/profiles';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

type F = Record<'systolic' | 'diastolic' | 'sugar' | 'spo2' | 'pulse' | 'temperature' | 'weight' | 'note', string>;
const blank: F = { systolic: '', diastolic: '', sugar: '', spo2: '', pulse: '', temperature: '', weight: '', note: '' };

export default function AddReading() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { active, unit, tz, queue, canWriteActive, sharedBy } = useProfiles();
  const { session } = useSession();
  const [f, setF] = useState<F>(blank);
  const [ctx, setCtx] = useState('');
  const [when, setWhen] = useState<Date | null>(null);
  const [open, setOpen] = useState({ weight: false, when: false, note: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<false | 'saved' | 'queued'>(false);

  const reset = useCallback(() => { setF(blank); setCtx(''); setWhen(null); setOpen({ weight: false, when: false, note: false }); setError(''); setSaved(false); }, []);
  useFocusEffect(useCallback(() => {
    if (!id) { reset(); return; }
    supabase.from('readings').select('*').eq('id', id).maybeSingle().then(({ data }) => {
      if (!data) return;
      const r = readingFromRow(data), s = (v: number | null) => (v == null ? '' : String(v));
      setF({ systolic: s(r.systolic), diastolic: s(r.diastolic), sugar: s(r.sugar), spo2: s(r.spo2), pulse: s(r.pulse), temperature: s(showTemp(r.temperatureC, unit)), weight: s(r.weightKg), note: r.note ?? '' });
      setCtx(r.sugarContext ?? ''); setWhen(new Date(r.recordedAt));
      setOpen({ weight: r.weightKg != null, when: true, note: !!r.note });
    });
  }, [id, reset, unit]));

  const set = (k: keyof F) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const pickDate = () => {
    const cur = when ?? new Date();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: cur, mode: 'date', maximumDate: new Date(), onChange: (_e, d) => {
        if (d) DateTimePickerAndroid.open({ value: d, mode: 'time', onChange: (_e2, t) => t && setWhen(t) });
      } });
    }
  };

  async function save() {
    if (!active) return;
    const form: ReadingForm = { ...f, sugarContext: ctx, recordedAt: when ? when.toISOString() : '' };
    const parsed = parseReadingForm(form, unit);
    if (!parsed.ok) return setError(parsed.error);
    setBusy(true);
    const row = readingToRow(parsed.data);
    if (id) {
      const { error: e } = await supabase.from('readings').update(row).eq('id', id);
      setBusy(false);
      if (e) return setError(isNetworkError(e) ? 'You appear to be offline. Editing needs a connection, so your changes were not saved.' : 'Could not save. Your entries are kept, so please try again.');
      setError(''); router.setParams({ id: '' }); router.navigate('/history');
      return;
    }
    const newId = Crypto.randomUUID(); // the same id on every retry, so a retry can never create a duplicate
    const { data, error: e } = await supabase.from('readings').insert({ id: newId, profile_id: active.id, ...row }).select().single();
    setBusy(false);
    if (e && isNetworkError(e)) { queue({ id: newId, profileId: active.id, values: parsed.data, queuedAt: Date.now() }); setError(''); return setSaved('queued'); }
    if (e || !data) return setError('Could not save. Your entries are kept, so please try again.');
    if (session) { // show it in History straight away
      const c = await readCache<unknown[]>(session.user.id, `readings:${active.id}`);
      writeCache(session.user.id, `readings:${active.id}`, [data, ...(c?.data ?? [])]);
    }
    setError(''); setSaved('saved');
  }

  const num = (k: keyof F, label: string, unitText: string, icon: keyof typeof ICONS, extra?: object) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
      <Ionicons name={ICONS[icon]} size={20} color={colors.violetText} />
      <Text style={{ flex: 1, color: colors.ink }}>{label}</Text>
      <TextInput accessibilityLabel={label} value={f[k]} onChangeText={set(k)} keyboardType="decimal-pad" placeholder="–" placeholderTextColor={colors.muted} style={inp} {...extra} />
      <Text style={{ width: 44, fontSize: 12, color: colors.muted }}>{unitText}</Text>
    </View>
  );
  const toggle = (k: keyof typeof open, icon: keyof typeof Ionicons.glyphMap, label: string) => (
    <Pressable key={k} accessibilityRole="button" accessibilityState={{ expanded: open[k] }} onPress={() => setOpen((o) => ({ ...o, [k]: !o[k] }))} style={{ flex: 1, minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: open[k] ? colors.violetText : colors.line, backgroundColor: open[k] ? colors.tint : colors.card, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={18} color={open[k] ? colors.violetText : colors.ink} /><Text style={{ color: open[k] ? colors.violetText : colors.ink }}>{label}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
          <ProfileRail />
          <Title>{id ? 'Edit reading' : 'Add reading'}</Title>
          {!active ? <Muted>Add a profile first, then you can record readings.</Muted> : !canWriteActive ? (
            <Muted>{`You have view-only access to ${active.fullName}.${sharedBy[active.id] ? ` Ask ${sharedBy[active.id]} for Editor access if you need to add readings.` : ''}`}</Muted>
          ) : saved ? (
            <View style={{ gap: 12 }} accessibilityRole="alert">
              <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>{saved === 'queued' ? 'Kept on this phone, not saved yet' : `Reading saved for ${active.fullName}`}</Text>
              {saved === 'queued' && <Muted>You appear to be offline. It will be sent to your account automatically when you are back online.</Muted>}
              <Button title="Add another reading" onPress={reset} />
              <Button title="View history" kind="plain" onPress={() => router.navigate('/history')} />
            </View>
          ) : (
            <>
              <Muted>Every field is optional, but enter at least one. Blood pressure needs both numbers.</Muted>
              <View style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }}>
                  <Ionicons name={ICONS.bp} size={20} color={colors.violetText} />
                  <Text style={{ flex: 1, color: colors.ink }}>Blood pressure</Text>
                  <TextInput accessibilityLabel="Systolic" value={f.systolic} onChangeText={set('systolic')} keyboardType="number-pad" placeholder="–" placeholderTextColor={colors.muted} style={inp} />
                  <Text style={{ fontWeight: '700' }}>/</Text>
                  <TextInput accessibilityLabel="Diastolic" value={f.diastolic} onChangeText={set('diastolic')} keyboardType="number-pad" placeholder="–" placeholderTextColor={colors.muted} style={inp} />
                </View>
                {num('sugar', 'Sugar', 'mg/dL', 'sugar')}
                <View style={{ flexDirection: 'row', gap: 4, paddingBottom: 10 }}>
                  {SUGAR_CONTEXTS.map((c) => (
                    <Pressable key={c} accessibilityRole="button" accessibilityState={{ selected: ctx === c }} onPress={() => setCtx(ctx === c ? '' : c)} style={{ flex: 1, minHeight: 40, borderRadius: 10, borderWidth: 1, borderColor: ctx === c ? colors.violetText : colors.line, backgroundColor: ctx === c ? colors.tint : colors.card, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: 11, color: ctx === c ? colors.violetText : colors.ink, textAlign: 'center' }}>{c}</Text>
                    </Pressable>
                  ))}
                </View>
                {num('spo2', 'SpO₂', '%', 'spo2')}
                {num('pulse', 'Pulse', 'BPM', 'pulse')}
                {num('temperature', 'Temperature', `°${unit}`, 'temperature')}
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>{toggle('weight', 'scale-outline', 'Weight')}{toggle('when', 'calendar-outline', 'Date')}{toggle('note', 'document-text-outline', 'Note')}</View>
              {open.weight && <View><Muted>Weight (kg)</Muted><TextInput accessibilityLabel="Weight in kilograms" value={f.weight} onChangeText={set('weight')} keyboardType="decimal-pad" style={[inp, { width: '100%', textAlign: 'left', fontWeight: '400' }]} /></View>}
              {open.when && (
                <View style={{ gap: 6 }}>
                  <Muted>Date and time</Muted>
                  {Platform.OS === 'ios' ? (
                    <DateTimePicker value={when ?? new Date()} mode="datetime" maximumDate={new Date()} onChange={(_e, d) => d && setWhen(d)} style={{ alignSelf: 'flex-start' }} />
                  ) : (
                    <Button title={when ? dateTimeLabel(when.toISOString(), tz) : 'Now. Tap to change'} kind="plain" onPress={pickDate} />
                  )}
                </View>
              )}
              {open.note && <View><Muted>Note</Muted><TextInput accessibilityLabel="Note" value={f.note} onChangeText={set('note')} multiline maxLength={500} style={[inp, { width: '100%', minHeight: 80, textAlign: 'left', fontWeight: '400', fontSize: 16 }]} /></View>}
              {error ? <ErrorText>{error}</ErrorText> : null}
              <Button title={busy ? 'Saving…' : id ? 'Save changes' : 'Save reading'} onPress={save} disabled={busy} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const inp = { width: 68, minHeight: 44, borderWidth: 1, borderColor: colors.line, borderRadius: 10, textAlign: 'center' as const, fontSize: 18, fontWeight: '700' as const, color: colors.ink, backgroundColor: colors.bg, paddingHorizontal: 4 };
