import type { ConfigContext, ExpoConfig } from 'expo/config';

// app.json holds the config; this only tells staging builds apart on the phone.
// Staging keeps the same bundle id so App Store products and RevenueCat work in
// both, which means a staging build replaces the production one when installed.
export default ({ config }: ConfigContext): ExpoConfig => {
  const staging = process.env.EXPO_PUBLIC_APP_ENV === 'staging';
  return {
    ...config,
    name: staging ? 'DBALL Staging' : config.name!,
    slug: config.slug!,
  };
};
