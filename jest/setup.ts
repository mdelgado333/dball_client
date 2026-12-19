// Tests assert the Spanish copy, so run them with a Spanish phone.
jest.mock('../i18n/device', () => ({ deviceLocale: () => 'es-ES' }));
// i18n saves the chosen language on the device.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
