// Sentry's Expo Metro config adds debug IDs for source maps; otherwise Expo defaults.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
