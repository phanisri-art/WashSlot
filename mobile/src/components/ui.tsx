import React from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { colors, statusColor } from '../theme';

export function Screen({ children, onRefresh, refreshing = false, padded = true }: { children: React.ReactNode; onRefresh?: () => void; refreshing?: boolean; padded?: boolean }) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={[padded && { padding: 16 }, { gap: 12, flexGrow: 1 }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: ViewStyle; onPress?: () => void }) {
  const Body = onPress ? Pressable : View;
  return <Body onPress={onPress} style={[s.card, style]}>{children}</Body>;
}

export function Button({ title, onPress, variant = 'primary', loading, disabled }: { title: string; onPress: () => void; variant?: 'primary' | 'ghost' | 'danger'; loading?: boolean; disabled?: boolean }) {
  const bg = variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger : 'transparent';
  const fg = variant === 'ghost' ? colors.text : '#fff';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled || loading ? 0.5 : pressed ? 0.85 : 1 }, variant === 'ghost' && { borderWidth: 1, borderColor: colors.border }]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontWeight: '700', fontSize: 16 }}>{title}</Text>}
    </Pressable>
  );
}

export function TextField({ label, error, ...rest }: TextInputProps & { label: string; error?: string | null }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted} style={[s.input, !!error && { borderColor: colors.danger }]} autoCapitalize="none" {...rest} />
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

export function Badge({ status }: { status: string }) {
  return <Text style={[s.badge, { backgroundColor: statusColor(status) }]}>{status.replace('_', ' ')}</Text>;
}

export function ErrorBanner({ message, onRetry }: { message: string | null; onRetry?: () => void }) {
  if (!message) return null;
  return (
    <View style={s.errBox}>
      <Text style={{ color: '#991b1b' }}>{message}</Text>
      {onRetry ? <Pressable onPress={onRetry}><Text style={{ color: colors.primary, fontWeight: '700' }}>Retry</Text></Pressable> : null}
    </View>
  );
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={{ alignItems: 'center', padding: 32, gap: 6 }}>
      <Text style={{ fontSize: 40 }}>🧺</Text>
      <Text style={{ fontWeight: '700', fontSize: 16, color: colors.text }}>{title}</Text>
      {hint ? <Text style={{ color: colors.muted, textAlign: 'center' }}>{hint}</Text> : null}
    </View>
  );
}

export function Loading() {
  return <View style={{ padding: 32 }}><ActivityIndicator size="large" color={colors.primary} /></View>;
}

export const H1 = ({ children }: { children: React.ReactNode }) => <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text }}>{children}</Text>;
export const H2 = ({ children }: { children: React.ReactNode }) => <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text }}>{children}</Text>;
export const Muted = ({ children }: { children: React.ReactNode }) => <Text style={{ color: colors.muted }}>{children}</Text>;

const s = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border, gap: 6 },
  btn: { paddingVertical: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  label: { color: colors.muted, fontSize: 13 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, fontSize: 16, color: colors.text },
  error: { color: colors.danger, fontSize: 12 },
  badge: { color: '#fff', fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden', alignSelf: 'flex-start' },
  errBox: { backgroundColor: '#fee2e2', padding: 12, borderRadius: 10, gap: 6 },
});
