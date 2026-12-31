import { Alert, Linking } from 'react-native';

// health-shortcut/make.py builds the shortcut with this name. The name changes when the shortcut does, so an
// old one on the iPhone is never started by mistake. Free Apple IDs cannot read Apple Health
// directly, so the shortcut reads it and opens this app with the numbers. Nothing goes over the internet.
const NAME = 'Ascend Health';
const FILE = 'https://github.com/Harsshveer/beast-mode-app/raw/main/health-shortcut/Ascend%20Health.shortcut';

const open = (url: string) =>
  Linking.openURL(url).catch((error) =>
    Alert.alert('Could not open it', error instanceof Error ? error.message : String(error)),
  );

export const syncHealth = () => open(`shortcuts://run-shortcut?name=${encodeURIComponent(NAME)}`);
export const getHealthShortcut = () => open(FILE);
