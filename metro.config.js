// Sentry's Metro config adds debug IDs to the bundle so EAS-uploaded source maps
// match the JS that ships in the build.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
