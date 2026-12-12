// Shared layout for the standalone auth screens (forgot / reset password, email
// link callback). Same intro palette and field style as the auth page in app/index.tsx.
import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './Icon';
import { fonts, intro } from '../constants/theme';

export function AuthShell({ title, text, children, back = true }: {
  title: string;
  text?: string;
  children?: React.ReactNode;
  back?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {back && (
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          hitSlop={8}
          style={s.back}
        >
          <Icon name="chevron-left-22" size={22} color={intro.text} />
        </Pressable>
      )}
      <KeyboardAvoidingView style={s.center} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.form}>
          <Text style={s.title}>{title}</Text>
          {text ? <Text style={s.text}>{text}</Text> : null}
          {children}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

export function AuthInput(props: TextInputProps) {
  return (
    <View style={s.input}>
      <TextInput style={s.inputText} placeholderTextColor={intro.textMuted} {...props} />
    </View>
  );
}

export function AuthSubmit({ label, onPress, loading }: { label: string; onPress: () => void; loading?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={loading} style={({ pressed }) => [s.submit, pressed && { opacity: 0.85 }]}>
      {loading ? <ActivityIndicator color={intro.onBrand} /> : <Text style={s.submitText}>{label}</Text>}
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: intro.bg },
  back: {
    marginLeft: 20,
    marginTop: 13,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, paddingBottom: 80 },
  form: { width: 317, alignItems: 'center', gap: 16 },
  title: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.26, color: intro.text, textAlign: 'center' },
  text: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: intro.textSecondary, textAlign: 'center' },
  input: {
    width: '100%',
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: intro.input,
    borderWidth: 1,
    borderColor: intro.border,
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  inputText: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: intro.text },
  submit: {
    width: '100%',
    height: 54,
    borderRadius: 999,
    backgroundColor: intro.brand,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  submitText: { fontFamily: fonts.bold, fontSize: 16, color: intro.onBrand },
});
