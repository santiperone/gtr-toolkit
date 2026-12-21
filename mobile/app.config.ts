/// <reference types="node" />
import type { ExpoConfig } from 'expo/config';

// CI sets APP_VERSION / APP_BUILD so SideStore sees every build as an update.
const version = process.env.APP_VERSION ?? '1.0.0';
const build = process.env.APP_BUILD ?? '1';
const BG = '#1b1c1f';

const config: ExpoConfig = {
  name: 'TuneKit',
  slug: 'tunekit',
  scheme: 'tunekit',
  version,
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: BG,
  ios: {
    bundleIdentifier: 'com.santiperone.tunekit',
    buildNumber: build,
    supportsTablet: false,
  },
  plugins: [
    'expo-router',
    'expo-status-bar',
    ['expo-splash-screen', { backgroundColor: BG, image: './assets/splash-icon.png', imageWidth: 160 }],
    [
      'react-native-audio-api',
      {
        // Lets the metronome keep playing with the screen locked.
        iosBackgroundMode: true,
        iosMicrophonePermission: 'TuneKit listens to your instrument to tune it.',
      },
    ],
  ],
  experiments: { typedRoutes: true },
};

export default config;
