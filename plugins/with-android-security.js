const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

function withAndroidSecurity(config) {
  return withAndroidManifest(config, (modConfig) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(modConfig.modResults);
    application.$['android:allowBackup'] = 'false';
    application.$['android:usesCleartextTraffic'] = 'false';
    return modConfig;
  });
}

module.exports = withAndroidSecurity;
