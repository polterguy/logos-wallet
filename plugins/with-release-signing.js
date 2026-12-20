/**
 * Local Android release builds sign with the upload key when ~/.gradle/gradle.properties names it, and with the debug
 * key otherwise, so test builds and the e2e journeys still work without it. The key and its passwords never enter this
 * repository. EAS Build ignores this: it signs with the key it keeps. See docs/release.md.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// logos: release signing';
const SIGNING = `
        release { ${MARK}
            if (findProperty('LOGOS_UPLOAD_STORE_FILE')) {
                storeFile file(findProperty('LOGOS_UPLOAD_STORE_FILE'))
                storePassword findProperty('LOGOS_UPLOAD_STORE_PASSWORD')
                keyAlias findProperty('LOGOS_UPLOAD_KEY_ALIAS')
                keyPassword findProperty('LOGOS_UPLOAD_KEY_PASSWORD')
            }
        }`;
const CHOICE =
  "signingConfig findProperty('LOGOS_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug";

function apply(gradle) {
  if (gradle.includes(MARK)) return gradle;
  const debug = /(signingConfigs\s*\{\s*\n\s*debug\s*\{[^}]*\})/;
  const release = /(buildTypes\s*\{[\s\S]*?\n\s*release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
  if (!debug.test(gradle) || !release.test(gradle))
    throw new Error(
      'with-release-signing: android/app/build.gradle no longer has the shape this plugin expects',
    );
  return gradle.replace(debug, `$1${SIGNING}`).replace(release, `$1${CHOICE}`);
}

module.exports = (config) =>
  withAppBuildGradle(config, (c) => {
    c.modResults.contents = apply(c.modResults.contents);
    return c;
  });
module.exports.apply = apply;
