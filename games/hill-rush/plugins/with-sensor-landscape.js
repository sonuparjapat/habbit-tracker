// Hill Rush is a side-view driving game, so it always runs sideways.
// Expo's "landscape" locks Android to ONE sideways direction; "sensorLandscape" lets the
// player hold the phone either way round (camera on the left or on the right).
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withSensorLandscape(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    const main = app?.activity?.find((a) => a.$['android:name'] === '.MainActivity');
    if (main) main.$['android:screenOrientation'] = 'sensorLandscape';
    return cfg;
  });
};
