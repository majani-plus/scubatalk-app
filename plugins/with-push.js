/**
 * Push notifications (behind PUSH_ENABLED in app.config.ts). Wording: plugins/push/PushFormat.{swift,kt}, tested
 * by plugins/push/test-format.sh. See the relay's README (https://github.com/majani-plus/scubatalk-push-relay) for the flow.
 *
 * iOS:
 *   - a Notification Service Extension target ("PushExtension") that decrypts the relay's `wp`
 *     with modules/web-push/ios/WebPushCrypto.swift (copied in: the extension has no pods);
 *   - the App Group on app and extension. The Keychain item uses the App Group as its access group,
 *     so no keychain-access-groups entitlement is added (that would move the app's default Keychain
 *     group, which expo-secure-store relies on);
 *   - `WebPushAppGroup` in both Info.plists, `aps-environment` on the app.
 * Android:
 *   - PushService (FirebaseMessagingService) and PushFormat (notification wording) copied into the app, firebase-messaging, the
 *     "alerts" channel, POST_NOTIFICATIONS;
 *   - google-services.json from GOOGLE_SERVICES_JSON through Expo's own `android.googleServicesFile`
 *     support (classpath, plugin and copy).
 *
 * Every step checks before it adds, so running prebuild twice (without --clean) changes nothing.
 * Owner setup: register the App Group and `<bundleId>.PushExtension` (with the App Group) in the
 * Apple developer account, and give fastlane a provisioning profile for the extension.
 */
const fs = require('node:fs');
const path = require('node:path');
const plist = require('@expo/plist').default;
const {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
  withEntitlementsPlist,
  withInfoPlist,
  withXcodeProject,
} = require('expo/config-plugins');

const NSE = 'PushExtension';
const NSE_SOURCES = ['NotificationService.swift', 'PushFormat.swift', 'WebPushCrypto.swift'];
const FIREBASE_MESSAGING = 'com.google.firebase:firebase-messaging:25.0.1';
const SERVICE = 'app.scubatalk.push.PushService';
/** The only host the native code fetches oversized pushes (`blob`) from. */
const relayHost = () => {
  try {
    return new URL(process.env.EXPO_PUBLIC_PUSH_RELAY_URL ?? '').host;
  } catch {
    return '';
  }
};

/** @param {import('expo/config').ExpoConfig} config @param {{ appGroup?: string, apsEnvironment?: string }} [options] */
module.exports = function withPush(config, options = {}) {
  const bundleId = config.ios?.bundleIdentifier;
  if (!bundleId) throw new Error('with-push: ios.bundleIdentifier is required');
  const appGroup = options.appGroup ?? `group.${bundleId}`;

  // ---------------------------------------------------------------- iOS app
  config = withInfoPlist(config, (c) => {
    c.modResults.WebPushAppGroup = appGroup;
    return c;
  });
  config = withEntitlementsPlist(config, (c) => {
    const groups = c.modResults['com.apple.security.application-groups'] ?? [];
    if (!groups.includes(appGroup)) groups.push(appGroup);
    c.modResults['com.apple.security.application-groups'] = groups;
    // Export re-signs with the distribution profile, which sets "production" for store builds.
    c.modResults['aps-environment'] ??= options.apsEnvironment ?? 'development';
    return c;
  });

  // ---------------------------------------------------------------- iOS extension files
  config = withDangerousMod(config, [
    'ios',
    (c) => {
      const dir = path.join(c.modRequest.platformProjectRoot, NSE);
      fs.mkdirSync(dir, { recursive: true });
      for (const file of ['NotificationService.swift', 'PushFormat.swift'])
        fs.copyFileSync(path.join(c.modRequest.projectRoot, 'plugins/push', file), path.join(dir, file));
      // One source of truth for the crypto: the module's file.
      fs.copyFileSync(
        path.join(c.modRequest.projectRoot, 'modules/web-push/ios/WebPushCrypto.swift'),
        path.join(dir, 'WebPushCrypto.swift'),
      );
      fs.writeFileSync(
        path.join(dir, `${NSE}-Info.plist`),
        plist.build({
          CFBundleDevelopmentRegion: '$(DEVELOPMENT_LANGUAGE)',
          CFBundleDisplayName: NSE,
          CFBundleExecutable: '$(EXECUTABLE_NAME)',
          CFBundleIdentifier: '$(PRODUCT_BUNDLE_IDENTIFIER)',
          CFBundleInfoDictionaryVersion: '6.0',
          CFBundleName: '$(PRODUCT_NAME)',
          CFBundlePackageType: '$(PRODUCT_BUNDLE_PACKAGE_TYPE)',
          // App Store Connect rejects extensions whose versions differ from the app's.
          CFBundleShortVersionString: c.version ?? '1.0.0',
          CFBundleVersion: c.ios?.buildNumber ?? '1',
          WebPushAppGroup: appGroup,
          PushRelayHost: relayHost(),
          NSExtension: {
            NSExtensionPointIdentifier: 'com.apple.usernotifications.service',
            NSExtensionPrincipalClass: '$(PRODUCT_MODULE_NAME).NotificationService',
          },
        }),
      );
      fs.writeFileSync(
        path.join(dir, `${NSE}.entitlements`),
        plist.build({ 'com.apple.security.application-groups': [appGroup] }),
      );
      return c;
    },
  ]);

  // ---------------------------------------------------------------- iOS extension target
  config = withXcodeProject(config, (c) => {
    const project = c.modResults;
    if (project.pbxTargetByName(NSE)) return c;

    // xcode's addTarget assumes these sections exist; a fresh Expo project has none.
    const objects = project.hash.project.objects;
    objects.PBXTargetDependency ??= {};
    objects.PBXContainerItemProxy ??= {};

    const group = project.addPbxGroup([...NSE_SOURCES, `${NSE}-Info.plist`, `${NSE}.entitlements`], NSE, NSE);
    project.addToPbxGroup(group.uuid, project.getFirstProject().firstProject.mainGroup);

    const appTarget = project.getFirstTarget();
    const target = project.addTarget(NSE, 'app_extension', NSE, `${bundleId}.${NSE}`);
    project.addBuildPhase(NSE_SOURCES, 'PBXSourcesBuildPhase', 'Sources', target.uuid);
    project.addBuildPhase([], 'PBXResourcesBuildPhase', 'Resources', target.uuid);
    project.addBuildPhase([], 'PBXFrameworksBuildPhase', 'Frameworks', target.uuid);

    // Embed the extension before the app's script phases; at the end, Xcode reports a dependency cycle.
    const phases = appTarget.firstTarget.buildPhases;
    const embed = phases.findIndex((p) => project.hash.project.objects.PBXCopyFilesBuildPhase?.[p.value]);
    const resources = phases.findIndex((p) => p.comment === 'Resources');
    if (embed > resources + 1 && resources >= 0) phases.splice(resources + 1, 0, ...phases.splice(embed, 1));

    // Build settings: copy signing team and deployment target from the app target.
    const configs = project.pbxXCBuildConfigurationSection();
    const appSettings = (name) =>
      Object.values(configs).find(
        (b) => b.buildSettings?.PRODUCT_BUNDLE_IDENTIFIER?.replace(/"/g, '') === bundleId && b.name === name,
      )?.buildSettings ?? {};
    for (const b of Object.values(configs)) {
      if (b.buildSettings?.PRODUCT_NAME !== `"${NSE}"`) continue;
      const app = appSettings(b.name);
      Object.assign(b.buildSettings, {
        CODE_SIGN_ENTITLEMENTS: `${NSE}/${NSE}.entitlements`,
        CODE_SIGN_STYLE: app.CODE_SIGN_STYLE ?? 'Automatic',
        ...(app.DEVELOPMENT_TEAM && { DEVELOPMENT_TEAM: app.DEVELOPMENT_TEAM }),
        IPHONEOS_DEPLOYMENT_TARGET: app.IPHONEOS_DEPLOYMENT_TARGET ?? '16.4',
        TARGETED_DEVICE_FAMILY: app.TARGETED_DEVICE_FAMILY ?? '1',
        SWIFT_VERSION: '5.0',
        // `#if DEBUG` in NotificationService.swift: payload logging in dev builds only.
        ...(b.name === 'Debug' && { SWIFT_ACTIVE_COMPILATION_CONDITIONS: 'DEBUG' }),
        CLANG_ENABLE_MODULES: 'YES',
        GENERATE_INFOPLIST_FILE: 'NO',
        MARKETING_VERSION: c.version ?? '1.0.0',
        CURRENT_PROJECT_VERSION: c.ios?.buildNumber ?? '1',
      });
    }
    return c;
  });

  // ---------------------------------------------------------------- Android
  if (process.env.GOOGLE_SERVICES_JSON) {
    config.android = { ...config.android, googleServicesFile: process.env.GOOGLE_SERVICES_JSON };
  } else {
    console.warn('with-push: GOOGLE_SERVICES_JSON is not set; Android builds will have no Firebase config.');
  }

  config = withAndroidManifest(config, (c) => {
    const manifest = c.modResults.manifest;
    manifest['uses-permission'] ??= [];
    if (!manifest['uses-permission'].some((p) => p.$['android:name'] === 'android.permission.POST_NOTIFICATIONS'))
      manifest['uses-permission'].push({ $: { 'android:name': 'android.permission.POST_NOTIFICATIONS' } });

    const app = manifest.application?.[0];
    if (!app) throw new Error('with-push: AndroidManifest has no <application>');
    app['meta-data'] = (app['meta-data'] ?? []).filter((m) => m.$['android:name'] !== 'app.scubatalk.push.RELAY_HOST');
    app['meta-data'].push({ $: { 'android:name': 'app.scubatalk.push.RELAY_HOST', 'android:value': relayHost() } });
    app.service ??= [];
    if (!app.service.some((s) => s.$['android:name'] === SERVICE))
      app.service.push({
        $: { 'android:name': SERVICE, 'android:exported': 'false' },
        // Priority above expo-notifications' own FCM service (if installed), so ours gets the messages.
        'intent-filter': [
          {
            $: { 'android:priority': '10' },
            action: [{ $: { 'android:name': 'com.google.firebase.MESSAGING_EVENT' } }],
          },
        ],
      });
    return c;
  });

  config = withAppBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes('com.google.firebase:firebase-messaging')) {
      c.modResults.contents = c.modResults.contents.replace(
        /dependencies\s*\{/,
        (m) => `${m}\n    implementation("${FIREBASE_MESSAGING}") // with-push`,
      );
    }
    return c;
  });

  config = withDangerousMod(config, [
    'android',
    (c) => {
      const dir = path.join(c.modRequest.platformProjectRoot, 'app/src/main/java/app/scubatalk/push');
      fs.mkdirSync(dir, { recursive: true });
      for (const file of ['PushService.kt', 'PushFormat.kt'])
        fs.copyFileSync(path.join(c.modRequest.projectRoot, 'plugins/push', file), path.join(dir, file));
      return c;
    },
  ]);

  return config;
};
