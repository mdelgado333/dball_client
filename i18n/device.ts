// The phone's locale ("es-ES", "en-US"…), from Hermes' Intl. Kept in its own module so
// tests can pin it. Not expo-localization: v16 doesn't compile with Xcode 26 (see a3742a9).
export const deviceLocale = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || 'es-ES';
  } catch {
    return 'es-ES';
  }
};
