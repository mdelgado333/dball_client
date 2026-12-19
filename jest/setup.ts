// Tests assert the Spanish copy, so run them with a Spanish phone.
jest.mock('../i18n/device', () => ({ deviceLocale: () => 'es-ES' }));
