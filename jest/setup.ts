// Tests assert the Spanish copy, so run them with a Spanish phone.
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'es', languageTag: 'es-ES', regionCode: 'ES' }],
}));
