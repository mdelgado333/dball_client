// Tests assert the Spanish copy, so run them with a Spanish phone.
jest.mock('../i18n/device', () => ({ deviceLocale: () => 'es-ES' }));
// i18n saves the chosen language on the device.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Native video and file modules: the loop renders as a plain view in tests.
jest.mock('expo-video', () => {
  const { View } = require('react-native');
  return {
    useVideoPlayer: () => ({ play: jest.fn(), pause: jest.fn() }),
    VideoView: (props: object) => require('react').createElement(View, { ...props, testID: 'exercise-loop' }),
  };
});
jest.mock('expo-file-system', () => ({
  cacheDirectory: 'file:///cache/',
  getInfoAsync: jest.fn(async () => ({ exists: false })),
  makeDirectoryAsync: jest.fn(async () => {}),
  downloadAsync: jest.fn(async () => ({ status: 200 })),
  moveAsync: jest.fn(async () => {}),
  deleteAsync: jest.fn(async () => {}),
}));
