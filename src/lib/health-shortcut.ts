import { Alert, Linking } from 'react-native';

// health-shortcut/make.py builds the shortcut with this name. The name changes when the shortcut does, so an
// old one on the iPhone is never started by mistake. Free Apple IDs cannot read Apple Health
// directly, so the shortcut reads it and opens this app with the numbers. Nothing goes over the internet.
export const SHORTCUT_NAME = 'Ascend Sync';
// The same, but it opens the ring's app first and waits, because only then does that app fill Apple Health.
export const RING_SHORTCUT_NAME = 'Ascend Ring';
const FILES = 'https://github.com/Harsshveer/beast-mode-app/raw/main/health-shortcut/';

const open = (url: string) =>
  Linking.openURL(url).catch((error) =>
    Alert.alert('Could not open it', error instanceof Error ? error.message : String(error)),
  );

const run = (name: string) => open(`shortcuts://run-shortcut?name=${encodeURIComponent(name)}`);
const get = (name: string) => open(`${FILES}${encodeURIComponent(name)}.shortcut`);

export const syncHealth = () => run(SHORTCUT_NAME);
export const syncRing = () => run(RING_SHORTCUT_NAME);
export const getHealthShortcut = () => get(SHORTCUT_NAME);
export const getRingShortcut = () => get(RING_SHORTCUT_NAME);
