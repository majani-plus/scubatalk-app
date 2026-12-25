import type { ConfigContext, ExpoConfig } from 'expo/config';

// Build numbers live on EAS (appVersionSource: remote) and increase on every store build.
const version = '1.3.2';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'ScubaTalk',
  slug: 'scubatalk',
  owner: 'majani-plus',
  version,
  scheme: 'scubatalk',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon/ios-default.png',
  ios: {
    bundleIdentifier: 'app.scubatalk',
    supportsTablet: false,
    icon: {
      light: './assets/icon/ios-default.png',
      dark: './assets/icon/ios-dark.png',
      tinted: './assets/icon/ios-tinted.png',
    },
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      NSPhotoLibraryUsageDescription: 'Choose photos to attach to your posts and messages.',
      NSCameraUsageDescription: 'Take a photo to attach to your post or message.',
    },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyTrackingDomains: [],
      NSPrivacyCollectedDataTypes: [
        {
          NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypeCrashData',
          NSPrivacyCollectedDataTypeLinked: false,
          NSPrivacyCollectedDataTypeTracking: false,
          NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
        },
        {
          NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypeOtherDiagnosticData',
          NSPrivacyCollectedDataTypeLinked: false,
          NSPrivacyCollectedDataTypeTracking: false,
          NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
        },
      ],
      NSPrivacyAccessedAPITypes: [
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
          NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
        },
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp',
          NSPrivacyAccessedAPITypeReasons: ['C617.1'],
        },
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategorySystemBootTime',
          NSPrivacyAccessedAPITypeReasons: ['35F9.1'],
        },
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryDiskSpace',
          NSPrivacyAccessedAPITypeReasons: ['E174.1'],
        },
      ],
    },
  },
  android: {
    package: 'app.scubatalk',
    adaptiveIcon: {
      foregroundImage: './assets/icon/android-adaptive-foreground.png',
      backgroundImage: './assets/icon/android-adaptive-background.png',
      monochromeImage: './assets/icon/android-monochrome.png',
    },
    // Off (Expo's default): with Android's predictive back on, some phones' system builds took the back button
    // themselves and left the app instead of going back a screen (feedback #107).
    predictiveBackGestureEnabled: false,
    userInterfaceStyle: 'automatic',
    // Open ScubaBoard links in the app. Not auto-verified (we can't host assetlinks.json on their domain), so
    // Android 12+ needs the user to select the domains in Open by default (src/lib/links.ts).
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: false,
        category: ['BROWSABLE', 'DEFAULT'],
        data: ['scubaboard.com', 'www.scubaboard.com'].map((host) => ({
          scheme: 'https',
          host,
          pathPrefix: '/community',
        })),
      },
    ],
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        image: './assets/splash/symbol.png',
        imageWidth: 96,
        backgroundColor: '#17375C',
        dark: { image: './assets/splash/symbol.png', backgroundColor: '#0B1A2E' },
      },
    ],
    ['expo-build-properties', { ios: { deploymentTarget: '16.4' }, android: { minSdkVersion: 24 } }],
    'expo-secure-store',
    [
      'expo-image-picker',
      {
        photosPermission: 'Choose photos to attach to your posts and messages.',
        cameraPermission: 'Take a photo to attach to your post or message.',
      },
    ],
    'expo-web-browser',
    // Push: Notification Service Extension, App Group, FCM service. Only when PUSH_ENABLED is set (needs APNs/Firebase keys).
    ...(process.env.PUSH_ENABLED ? ['expo-notifications', './plugins/with-push.js'] : []),
    // Source map and dSYM upload hooks only when a Sentry token is present (EAS release builds).
    ...(process.env.SENTRY_AUTH_TOKEN
      ? [
          [
            '@sentry/react-native/expo',
            { organization: process.env.SENTRY_ORG, project: process.env.SENTRY_PROJECT },
          ] as [string, object],
        ]
      : []),
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    eas: {
      projectId: '476c1f44-bb6d-4c11-a78e-7cf16661c50f',
      // Tells EAS to create and sign the push extension's App ID and profile (with the App Group).
      ...(process.env.PUSH_ENABLED && {
        build: {
          experimental: {
            ios: {
              appExtensions: [
                {
                  targetName: 'PushExtension',
                  bundleIdentifier: 'app.scubatalk.PushExtension',
                  entitlements: { 'com.apple.security.application-groups': ['group.app.scubatalk'] },
                },
              ],
            },
          },
        },
      }),
    },
    /** Store builds hide the "Create account" link (account-deletion rules); dev builds show it. */
    signUpLink: process.env.APP_VARIANT === 'development',
  },
});
