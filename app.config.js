module.exports = ({ config }) => {
  const androidGoogleMapsApiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim() || undefined;
  const iosGoogleMapsApiKey = process.env.GOOGLE_MAPS_IOS_API_KEY?.trim() || undefined;

  const existingPlugins = Array.isArray(config.plugins) ? config.plugins : [];
  const withoutMaps = existingPlugins.filter((plugin) =>
    Array.isArray(plugin) ? plugin[0] !== 'react-native-maps' : plugin !== 'react-native-maps',
  );

  const mapsOptions = {
    ...(androidGoogleMapsApiKey ? { androidGoogleMapsApiKey } : {}),
    ...(iosGoogleMapsApiKey ? { iosGoogleMapsApiKey } : {}),
  };

  return {
    ...config,
    plugins: [...withoutMaps, ['react-native-maps', mapsOptions]],
  };
};
