/**
 * Ads switch for this game.
 *
 * false (now): no ad code is included at all, so no advertising ID and no data collected.
 * Turning ads on later is a planned, one-time change (see games/README.md → "Adding ads later"):
 *   1. install react-native-google-mobile-ads and add its config plugin with the AdMob app id,
 *   2. show Google's consent form (UMP) on first launch where required,
 *   3. remove "com.google.android.gms.permission.AD_ID" from blockedPermissions in app.json,
 *   4. set ADS_ENABLED = true and render ads only where AdBanner/showRewarded are used,
 *   5. set `ads: true` for this game in web/src/lib/games.js and update Play Console (Ads + Data safety).
 * Screens never mention ads directly; they read ADS_ENABLED, so their text stays correct either way.
 */
export const ADS_ENABLED = false;
