/**
 * Signs release builds with the Ardoise key when ~/.gradle/gradle.properties defines
 * ARDOISE_STORE_FILE / ARDOISE_STORE_PASSWORD / ARDOISE_KEY_ALIAS / ARDOISE_KEY_PASSWORD.
 * Without them it keeps the template's debug signing, so the build still works anywhere.
 * Every update must be signed with the same key, or Android refuses to install it.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// ardoise-release-signing';

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes(MARK)) return cfg;
    src = src.replace(
      /signingConfigs\s*\{/,
      `signingConfigs {
        ${MARK}
        release {
            if (project.hasProperty('ARDOISE_STORE_FILE')) {
                storeFile file(ARDOISE_STORE_FILE)
                storePassword ARDOISE_STORE_PASSWORD
                keyAlias ARDOISE_KEY_ALIAS
                keyPassword ARDOISE_KEY_PASSWORD
            }
        }`,
    );
    // in buildTypes.release, use the release config when the key is configured
    src = src.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
      `$1signingConfig project.hasProperty('ARDOISE_STORE_FILE') ? signingConfigs.release : signingConfigs.debug`,
    );
    cfg.modResults.contents = src;
    return cfg;
  });
};
