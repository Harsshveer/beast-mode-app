import config from '../../app.json';

// From the app's own code and not from its shell, so the number is right even when only the code was updated.
export const APP_NAME = config.expo.ios.infoPlist.CFBundleDisplayName;
export const BUILD = config.expo.ios.buildNumber;
