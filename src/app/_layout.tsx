import { DarkTheme, ThemeProvider } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { StatusBar } from 'expo-status-bar';

import { StoreProvider } from '@/lib/store';
import { colors } from '@/theme';

// Shows what went wrong instead of closing the app.
export { ErrorBoundary } from 'expo-router';

const black = { backgroundColor: colors.background };

export default function Layout() {
  return (
    <ThemeProvider value={DarkTheme}>
      <StatusBar style="light" />
      <StoreProvider>
        <NativeTabs tintColor={colors.volt}>
          <NativeTabs.Trigger name="index" contentStyle={black}>
            <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf="checklist" />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="settings" contentStyle={black}>
            <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf="gearshape.fill" />
          </NativeTabs.Trigger>
        </NativeTabs>
      </StoreProvider>
    </ThemeProvider>
  );
}
