import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ReactNode, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { c } from '../lib/theme';

export const notify = (title: string, message = '') =>
  Platform.OS === 'web' ? window.alert(`${title}${message ? '\n' + message : ''}`) : Alert.alert(title, message);
export const confirm = (title: string, message: string, onYes: () => void) =>
  Platform.OS === 'web' ? void (window.confirm(`${title}\n${message}`) && onYes())
    : Alert.alert(title, message, [{ text: 'No' }, { text: 'Yes', onPress: onYes }]);

export function Screen({ children, scroll = true, footer }: { children: ReactNode; scroll?: boolean; footer?: ReactNode }) {
  return (
    <View style={s.screen}>
      {scroll ? <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        : <View style={[s.content, { flex: 1 }]}>{children}</View>}
      {footer ? <View style={s.footer}>{footer}</View> : null}
    </View>
  );
}
export const T = ({ children, v, style, lines }: { children: ReactNode; v?: 'h1' | 'h2' | 'muted' | 'bold' | 'gold' | 'error'; style?: any; lines?: number }) =>
  <Text numberOfLines={lines} style={[s.text, v && s[v], style]} accessibilityRole={v === 'h1' || v === 'h2' ? 'header' : undefined}>{children}</Text>;

export function Button({ title, onPress, kind = 'primary', disabled, icon }: {
  title: string; onPress: () => unknown; kind?: 'primary' | 'outline' | 'link'; disabled?: boolean; icon?: keyof typeof Ionicons.glyphMap }) {
  const [busy, setBusy] = useState(false);
  const color = kind === 'primary' ? c.gold : c.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled || busy}
      onPress={async () => {
        setBusy(true);
        try { await onPress(); } catch (e: any) { notify('Could not complete', e.message); } finally { setBusy(false); }
      }}
      style={({ pressed }) => [kind === 'link' ? s.link : s.btn, kind === 'outline' && s.outline, (disabled || pressed) && { opacity: 0.55 }]}>
      {busy ? <ActivityIndicator color={color} /> : <>
        {icon && <Ionicons name={icon} size={18} color={color} />}
        <Text style={[s.btnText, { color }]}>{title}</Text></>}
    </Pressable>
  );
}
export function Input({ label, ...p }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor="#999" {...p}
        style={[s.input, p.multiline && { minHeight: 90, textAlignVertical: 'top' }]} />
    </View>
  );
}
export const Card = ({ children, onPress, style, selected }: { children: ReactNode; onPress?: () => void; style?: ViewStyle; selected?: boolean }) => {
  const st = [s.card, selected && { borderColor: c.gold, borderWidth: 2 }, style];
  return onPress ? <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={st}>{children}</Pressable>
    : <View style={st}>{children}</View>;
};
export const Row = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => <View style={[s.row, style]}>{children}</View>;
export function Chips<V extends string>({ options, value, onChange }: { options: { value: V; label: string; disabled?: boolean }[]; value?: V; onChange: (v: V) => void }) {
  return (
    <View style={s.chips}>
      {options.map((o) => (
        <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: o.value === value, disabled: o.disabled }}
          disabled={o.disabled} onPress={() => onChange(o.value)}
          style={[s.chip, o.value === value && s.chipOn, o.disabled && { opacity: 0.35 }]}>
          <Text style={{ color: o.value === value ? c.gold : c.ink }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
export const Empty = ({ icon, title, action, onPress }: { icon: keyof typeof Ionicons.glyphMap; title: string; action?: string; onPress?: () => void }) => (
  <View style={s.center}>
    <Ionicons name={icon} size={46} color={c.gold} />
    <T style={{ textAlign: 'center' }}>{title}</T>
    {action && onPress ? <Button title={action} onPress={onPress} /> : null}
  </View>
);
/** Renders loading / error states until data is ready. */
export function State<D>({ data, error, loading, reload, children }: { data?: D; error: string; loading: boolean; reload: () => void; children: (d: D) => ReactNode }) {
  if (error) return <Empty icon="cloud-offline-outline" title={error} action="Try again" onPress={reload} />;
  if (data === undefined) return loading ? <View style={s.center}><ActivityIndicator size="large" color={c.gold} /></View> : null;
  return <>{children(data)}</>;
}
export const SignInPrompt = ({ what }: { what: string }) =>
  <View style={s.screen}><Empty icon="person-circle-outline" title={`Sign in to ${what}`} action="Sign in" onPress={() => router.push('/auth/login')} /></View>;

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.cream },
  content: { padding: 16, gap: 12, width: '100%', maxWidth: 720, alignSelf: 'center' },
  footer: { padding: 16, borderTopWidth: 1, borderColor: c.line, backgroundColor: c.white, gap: 8 },
  text: { color: c.ink, fontSize: 15, lineHeight: 21 },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: 0.3 },
  h2: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  muted: { color: c.grey, fontSize: 13 }, bold: { fontWeight: '700' }, gold: { color: c.goldDark, fontWeight: '700' }, error: { color: c.red },
  btn: { flexDirection: 'row', gap: 8, backgroundColor: c.black, borderRadius: 4, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  outline: { backgroundColor: 'transparent', borderWidth: 1, borderColor: c.ink },
  link: { flexDirection: 'row', gap: 6, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontWeight: '700', fontSize: 15, letterSpacing: 0.5 },
  label: { fontSize: 13, color: c.grey },
  input: { backgroundColor: c.white, borderWidth: 1, borderColor: c.line, borderRadius: 4, paddingHorizontal: 12, minHeight: 46, fontSize: 15, color: c.ink },
  card: { backgroundColor: c.white, borderRadius: 8, borderWidth: 1, borderColor: c.line, padding: 14, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: c.line, backgroundColor: c.white, borderRadius: 20, paddingHorizontal: 14, minHeight: 38, justifyContent: 'center' },
  chipOn: { backgroundColor: c.black, borderColor: c.black },
  center: { padding: 32, gap: 14, alignItems: 'center', justifyContent: 'center' },
});
