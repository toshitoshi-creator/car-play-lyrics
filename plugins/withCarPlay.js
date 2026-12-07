// Expo config plugin: generate the native setup needed for CarPlay (react-native-carplay) and Spotify login.
//
// `npx expo prebuild` applies the following to ios/:
//   1. CarPlay Audio entitlement
//   2. Scene setup in Info.plist (phone screen + CarPlay screen)
//   3. Replace AppDelegate.swift with the scene-aware version
//   4. Add PhoneSceneDelegate / CarSceneDelegate / SpotifyURLHandler to the Xcode project
//   5. Add the RNCarPlay / SpotifyURLHandler imports to the bridging header
//
// The native source templates live in plugins/ios/.
const fs = require('fs');
const path = require('path');
const {
  withEntitlementsPlist,
  withInfoPlist,
  withDangerousMod,
  withXcodeProject,
  IOSConfig,
} = require('expo/config-plugins');

const TEMPLATE_DIR = path.join(__dirname, 'ios');

// Files copied into ios/<ProjectName>/ (the build-target ones are added to the Xcode project)
const SOURCE_FILES = ['PhoneSceneDelegate.swift', 'CarSceneDelegate.swift', 'SpotifyURLHandler.m'];
const HEADER_FILES = ['SpotifyURLHandler.h'];

const BRIDGING_MARKER = '// @generated withCarPlay';
const BRIDGING_IMPORTS = `${BRIDGING_MARKER}
#if __has_include(<react-native-carplay/RNCarPlay.h>)
#import <react-native-carplay/RNCarPlay.h>
#else
#import "RNCarPlay.h"
#endif
#import "SpotifyURLHandler.h"
`;

// With CARPLAY_ENTITLEMENT=0, build without the entitlement.
// Signing fails on a physical iPhone until Apple has approved the CarPlay entitlement, so use this to test only the iPhone screen.
// (The CarPlay screen won't appear on a physical device. The simulator works either way.)
const withCarPlayEntitlement = (config) =>
  withEntitlementsPlist(config, (cfg) => {
    if (process.env.CARPLAY_ENTITLEMENT === '0') {
      delete cfg.modResults['com.apple.developer.carplay-audio'];
    } else {
      cfg.modResults['com.apple.developer.carplay-audio'] = true;
    }
    return cfg;
  });

const withSceneManifest = (config) =>
  withInfoPlist(config, (cfg) => {
    cfg.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: true,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: 'Phone',
            UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).PhoneSceneDelegate',
          },
        ],
        CPTemplateApplicationSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: 'CarPlay',
            UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).CarSceneDelegate',
          },
        ],
      },
    };
    return cfg;
  });

const withNativeSources = (config) =>
  withDangerousMod(config, [
    'ios',
    (cfg) => {
      const projectRoot = cfg.modRequest.projectRoot;
      const projectName = IOSConfig.XcodeUtils.getProjectName(projectRoot);
      const targetDir = path.join(cfg.modRequest.platformProjectRoot, projectName);

      // AppDelegate: replace the Expo template with the scene-aware version
      const appDelegatePath = path.join(targetDir, 'AppDelegate.swift');
      if (!fs.existsSync(appDelegatePath)) {
        throw new Error(`[withCarPlay] ${appDelegatePath} not found (this plugin assumes a Swift AppDelegate from Expo SDK 54)`);
      }
      fs.copyFileSync(path.join(TEMPLATE_DIR, 'AppDelegate.swift'), appDelegatePath);

      for (const file of [...SOURCE_FILES, ...HEADER_FILES]) {
        fs.copyFileSync(path.join(TEMPLATE_DIR, file), path.join(targetDir, file));
      }

      // Bridging header
      const bridgingPath = path.join(targetDir, `${projectName}-Bridging-Header.h`);
      const current = fs.existsSync(bridgingPath) ? fs.readFileSync(bridgingPath, 'utf8') : '';
      if (!current.includes(BRIDGING_MARKER)) {
        fs.writeFileSync(bridgingPath, `${current.trimEnd()}\n\n${BRIDGING_IMPORTS}`);
      }
      return cfg;
    },
  ]);

const withXcodeSources = (config) =>
  withXcodeProject(config, (cfg) => {
    const project = cfg.modResults;
    const projectName = IOSConfig.XcodeUtils.getProjectName(cfg.modRequest.projectRoot);

    for (const file of SOURCE_FILES) {
      const filepath = path.join(projectName, file);
      if (!project.hasFile(filepath)) {
        IOSConfig.XcodeUtils.addBuildSourceFileToGroup({ filepath, groupName: projectName, project });
      }
    }
    // .h files live in the same folder as the bridging header, so they don't need to be in the project
    return cfg;
  });

module.exports = function withCarPlay(config) {
  config = withCarPlayEntitlement(config);
  config = withSceneManifest(config);
  config = withNativeSources(config);
  config = withXcodeSources(config);
  return config;
};
