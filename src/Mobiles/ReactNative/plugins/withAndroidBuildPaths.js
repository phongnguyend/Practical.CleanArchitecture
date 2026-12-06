const { withAppBuildGradle, withProjectBuildGradle } = require('expo/config-plugins');

// CMake hashes long object paths before Ninja reaches Windows' path limit.
module.exports = function withAndroidBuildPaths(config) {
  config = withAppBuildGradle(config, config => {
    const marker = '// Classified Ads: portable native object paths';
    if (!config.modResults.contents.includes(marker)) {
      config.modResults.contents += `
${marker}
android.defaultConfig.externalNativeBuild.cmake.arguments "-DCMAKE_OBJECT_PATH_MAX=240"
if (System.getProperty("os.name").toLowerCase().contains("windows")) {
    android.externalNativeBuild.cmake.buildStagingDirectory = rootProject.file("../../../../.tmp/reactnative-cxx/app")
}
`;
    }
    return config;
  });
  return withProjectBuildGradle(config, config => {
    const marker = '// Classified Ads: portable library native object paths';
    if (!config.modResults.contents.includes(marker)) {
      config.modResults.contents += `
${marker}
subprojects { library ->
    library.plugins.withId("com.android.library") {
        library.android.defaultConfig.externalNativeBuild.cmake.arguments "-DCMAKE_OBJECT_PATH_MAX=240"
        if (System.getProperty("os.name").toLowerCase().contains("windows")) {
            library.android.externalNativeBuild.cmake.buildStagingDirectory = rootProject.file("../../../../.tmp/reactnative-cxx/" + library.name)
        }
    }
}
`;
    }
    return config;
  });
};
