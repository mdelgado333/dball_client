// Onboarding (V3 · Intro v4 — "tres pistas, un fondo") + auth as page 4 of the pager.
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import AuthService from '../services/auth.service';
import { Icon } from '../components/Icon';
import { fonts, intro } from '../constants/theme';
import { errorCode, track } from '../lib/analytics';

const SLIDES = [
  { key: 'trainings', color: intro.trainings, items: 5 },
  { key: 'courses', color: intro.courses, items: 4 },
  { key: 'physical', color: intro.physical, items: 4 },
] as const;

const PAGES = SLIDES.length + 1; // + auth

export default function IndexScreen() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const pager = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setPage(Math.round(e.nativeEvent.contentOffset.x / width));
  const goTo = (i: number) => pager.current?.scrollTo({ x: i * width, animated: true });

  const onAuthPage = page === PAGES - 1;
  useEffect(() => track('onboarding-slide-viewed', { index: page, slide: SLIDES[page]?.key ?? 'auth' }), [page]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScroll}
          keyboardShouldPersistTaps="handled"
        >
          {SLIDES.map((slide) => (
            <View key={slide.key} style={[styles.page, { width }]}>
              <Text style={styles.title}>{t(`onboarding.${slide.key}-title`)}</Text>
              <Text style={[styles.eyebrow, { color: slide.color }]}>{t(`onboarding.${slide.key}-eyebrow`)}</Text>
              <Text style={styles.description}>{t(`onboarding.${slide.key}-description`)}</Text>
              <View style={styles.list}>
                {Array.from({ length: slide.items }, (_, i) => (
                  <View key={i} style={styles.listItem}>
                    <Icon name="check" size={17} color={slide.color} />
                    <Text style={styles.listText}>{t(`onboarding.${slide.key}-item${i + 1}`)}</Text>
                  </View>
                ))}
              </View>
            </View>
          ))}
          <View style={[styles.page, { width }]}>
            <AuthForm />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Footer stays put across slides; on the auth page it disappears. */}
      {!onAuthPage && (
        <View style={styles.footer}>
          <View style={styles.pagination}>
            {SLIDES.map((slide, i) =>
              i === page ? (
                <Icon key={slide.key} name="ball" size={22} color={slide.color} />
              ) : (
                <Pressable key={slide.key} onPress={() => goTo(i)} style={styles.dot} />
              )
            )}
            <Pressable onPress={() => goTo(SLIDES.length)} style={styles.dot} />
            {page === 0 && (
              <View style={styles.swipe}>
                <Text style={styles.swipeText}>{t('onboarding.swipe')}</Text>
                <Icon name="chevron-right-small" size={13} color={intro.textMuted} />
              </View>
            )}
          </View>
          <Pressable onPress={() => goTo(SLIDES.length)} hitSlop={12}>
            <Text style={styles.skip}>{t('onboarding.skip')}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function AuthForm() {
  const router = useRouter();
  const { t } = useTranslation();
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeatedPassword, setRepeatedPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showRepeated, setShowRepeated] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const emailRegex = /^[\w-]+(\.[\w-]+)*@([\w-]+\.)+[a-zA-Z]{2,7}$/;
    if (!emailRegex.test(email)) return Alert.alert(t('common.error'), t('auth.invalid-email'));
    if (isRegistering && password !== repeatedPassword) return Alert.alert(t('common.error'), t('auth.password-mismatch'));

    setLoading(true);
    const method = isRegistering ? 'signup' : 'login';
    track('auth-started', { method });
    try {
      const credentials = { email, password };
      const session = isRegistering ? await AuthService.register(credentials) : await AuthService.login(credentials);
      track('auth-succeeded', { method, needs_email_confirmation: !session });
      if (session) {
        router.replace('/(tabs)/(explore)');
      } else {
        // Sign-up succeeded but the project requires email confirmation.
        Alert.alert(t('auth.confirm-email-title'), t('auth.confirm-email-message'));
        setIsRegistering(false);
      }
    } catch (error) {
      track('auth-failed', { method, error_code: errorCode(error) });
      const message = error instanceof Error && error.message ? error.message : t('auth.generic-error');
      Alert.alert(t('common.error'), message);
    } finally {
      setLoading(false);
    }
  };

  const title = isRegistering ? t('auth.register') : t('auth.login');

  return (
    <View style={styles.form}>
      <Text style={styles.formTitle}>{title}</Text>
      <View style={styles.input}>
        <TextInput
          style={styles.inputText}
          placeholder={t('auth.email-placeholder')}
          placeholderTextColor={intro.textMuted}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />
      </View>
      <PasswordInput
        placeholder={t('auth.password-placeholder')}
        value={password}
        onChangeText={setPassword}
        visible={showPassword}
        onToggle={() => setShowPassword((v) => !v)}
      />
      {isRegistering && (
        <PasswordInput
          placeholder={t('auth.confirm-password-placeholder')}
          value={repeatedPassword}
          onChangeText={setRepeatedPassword}
          visible={showRepeated}
          onToggle={() => setShowRepeated((v) => !v)}
        />
      )}
      <Pressable onPress={submit} disabled={loading} style={({ pressed }) => [styles.submit, pressed && { opacity: 0.85 }]}>
        {loading ? <ActivityIndicator color={intro.onBrand} /> : <Text style={styles.submitText}>{title}</Text>}
      </Pressable>
      <Pressable onPress={() => setIsRegistering((v) => !v)} hitSlop={8}>
        <Text style={styles.switchText}>{isRegistering ? t('auth.has-account') : t('auth.no-account')}</Text>
      </Pressable>
      {!isRegistering && (
        <Pressable onPress={() => router.push({ pathname: '/forgot-password', params: { email } })} hitSlop={8}>
          <Text style={styles.forgotText}>{t('auth.forgot-link')}</Text>
        </Pressable>
      )}
    </View>
  );
}

function PasswordInput(props: {
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  visible: boolean;
  onToggle: () => void;
}) {
  return (
    <View style={styles.input}>
      <TextInput
        style={styles.inputText}
        placeholder={props.placeholder}
        placeholderTextColor={intro.textMuted}
        secureTextEntry={!props.visible}
        value={props.value}
        onChangeText={props.onChangeText}
      />
      <Pressable onPress={props.onToggle} hitSlop={8}>
        <Icon name="eye" size={20} color={props.visible ? intro.textSecondary : intro.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: intro.bg },
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, paddingBottom: 120 },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 25,
    lineHeight: 28,
    letterSpacing: 0.25,
    color: intro.text,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  eyebrow: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 2.2, textTransform: 'uppercase', marginTop: 16 },
  description: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22.5,
    color: intro.textSecondary,
    textAlign: 'center',
    width: 290,
    marginTop: 20,
  },
  list: { width: 272, gap: 13, marginTop: 28, minHeight: 152 },
  listItem: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  listText: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 19.5, color: intro.text },

  footer: { position: 'absolute', left: 0, right: 0, bottom: 40, alignItems: 'center', gap: 24 },
  pagination: { flexDirection: 'row', alignItems: 'center', gap: 11, height: 22 },
  dot: { width: 9, height: 9, borderRadius: 4.5, backgroundColor: intro.dot },
  swipe: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 8 },
  swipeText: { fontFamily: fonts.semibold, fontSize: 12, color: intro.textMuted },
  skip: { fontFamily: fonts.semibold, fontSize: 15, color: intro.textMuted },

  form: { width: 317, alignItems: 'center', gap: 16 },
  formTitle: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.26, color: intro.text, marginBottom: 0 },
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
  forgotText: { fontFamily: fonts.medium, fontSize: 14, color: intro.textMuted },
  switchText: { fontFamily: fonts.semibold, fontSize: 14, color: intro.textSecondary, textDecorationLine: 'underline', marginTop: 4 },
});
