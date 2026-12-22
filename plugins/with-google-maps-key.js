const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

function withGoogleMapsKey(config) {
  return withAndroidManifest(config, (modConfig) => {
    const mainApplication = AndroidConfig.Manifest.getMainApplicationOrThrow(modConfig.modResults);
    const androidApiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim();

    if (androidApiKey) {
      AndroidConfig.Manifest.addMetaDataItemToMainApplication(
        mainApplication,
        'com.google.android.geo.API_KEY',
        androidApiKey,
      );
    } else {
      AndroidConfig.Manifest.removeMetaDataItemFromMainApplication(
        mainApplication,
        'com.google.android.geo.API_KEY',
      );
    }

    return modConfig;
  });
}

module.exports = withGoogleMapsKey;
