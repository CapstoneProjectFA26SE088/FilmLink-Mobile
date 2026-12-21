const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');

function upsertProperty(content, key, value) {
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  if (pattern.test(content)) {
    return content.replace(pattern, line);
  }
  const suffix = content.endsWith('\n') ? '' : '\n';
  return `${content}${suffix}${line}\n`;
}

function withGradleWrapper(config, options = {}) {
  const version = options.version || '9.9.4';
  const sha256 = options.sha256 || '';
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const wrapperPath = path.join(
        modConfig.modRequest.platformProjectRoot,
        'gradle',
        'wrapper',
        'gradle-wrapper.properties',
      );
      if (!fs.existsSync(wrapperPath)) {
        return modConfig;
      }
      let content = fs.readFileSync(wrapperPath, 'utf8');
      const distributionUrl = `https\\://services.gradle.org/distributions/gradle-${version}-bin.zip`;
      content = upsertProperty(content, 'distributionUrl', distributionUrl);
      if (sha256) {
        content = upsertProperty(content, 'distributionSha256Sum', sha256);
      }
      fs.writeFileSync(wrapperPath, content, 'utf8');
      return modConfig;
    },
  ]);
}

module.exports = withGradleWrapper;
