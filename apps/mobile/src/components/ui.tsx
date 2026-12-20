import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors } from '@/lib/theme';

export function Field({ label, ...props }: { label: string } & TextInputProps) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted} style={s.input} autoCapitalize="none" {...props} />
    </View>
  );
}

export function Button({ title, onPress, kind = 'primary', disabled }: { title: string; onPress: () => void; kind?: 'primary' | 'plain' | 'danger'; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [s.btn, kind === 'primary' && s.primary, kind === 'danger' && s.dangerBtn, pressed && { opacity: 0.7 }, disabled && { opacity: 0.5 }]}>
      <Text style={[s.btnText, kind === 'primary' && { color: colors.bg }, kind === 'danger' && { color: colors.bad }]}>{title}</Text>
    </Pressable>
  );
}

export const Card = ({ children }: { children: ReactNode }) => <View style={s.card}>{children}</View>;
export const Title = ({ children }: { children: ReactNode }) => <Text style={s.title} accessibilityRole="header">{children}</Text>;
export const Muted = ({ children }: { children: ReactNode }) => <Text style={s.muted}>{children}</Text>;
export const ErrorText = ({ children }: { children: ReactNode }) => <Text style={s.error} accessibilityRole="alert">{children}</Text>;

export const s = StyleSheet.create({
  field: { gap: 5 },
  label: { fontSize: 13, fontWeight: '500', color: colors.ink },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 14, fontSize: 16, color: colors.ink, backgroundColor: colors.bg },
  btn: { minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, backgroundColor: colors.card },
  primary: { backgroundColor: colors.ink, borderColor: colors.ink },
  dangerBtn: { borderColor: colors.bad },
  btnText: { fontSize: 16, fontWeight: '600', color: colors.ink },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 16, gap: 12 },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5, color: colors.ink },
  muted: { fontSize: 13, color: colors.muted },
  error: { color: colors.bad, fontSize: 14 },
});

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center', backgroundColor: on ? colors.tint : 'transparent' }}>
      <Text style={{ color: on ? colors.violetText : colors.muted, fontWeight: on ? '700' : '400' }}>{label}</Text>
    </Pressable>
  );
}

