import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { FEEDBACK_URL } from '@/features/whatsnew/notes';

export const PRIVACY_URL = 'https://scubatalk.app/privacy';
export const IDEA_URL = `${FEEDBACK_URL}/new?type=idea`;

/** "1.0.0 (9)": the store version and the build number (same on iOS and Android). */
export const versionLabel = () => {
  const v = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '';
  return Application.nativeBuildVersion ? `${v} (${Application.nativeBuildVersion})` : v;
};

/** Pre-fills the bug form's device field (editable there, seen only by the team). */
export const bugReportUrl = () => {
  const device = [
    `ScubaTalk ${versionLabel()}`,
    `${Device.osName ?? ''} ${Device.osVersion ?? ''}`.trim(),
    Device.modelName,
  ]
    .filter(Boolean)
    .join(', ');
  return `${FEEDBACK_URL}/new?type=issue&device=${encodeURIComponent(device)}`;
};
