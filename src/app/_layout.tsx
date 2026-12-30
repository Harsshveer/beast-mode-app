import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { useKeepTracking } from '@/lib/run-tracker';
import { StoreProvider } from '@/lib/store';
import { useHealthSync } from '@/lib/use-health-sync';
import { useWidgets } from '@/lib/use-widgets';
import { colors } from '@/theme';

// Shows what went wrong instead of closing the app.
export { ErrorBoundary } from 'expo-router';

export const unstable_settings = { anchor: '(tabs)' };

function Background() {
  useHealthSync();
  useKeepTracking();
  useWidgets();
  return null;
}

// On a page with a big map a finger moves the map, so only the back button leaves it.
const mapPage = { gestureEnabled: false };

export default function Layout() {
  return (
    <ThemeProvider value={DarkTheme}>
      <StatusBar style="light" />
      <StoreProvider>
        <Background />
        <Stack
          screenOptions={{
            headerTransparent: true,
            headerTitle: '',
            headerBackButtonDisplayMode: 'minimal',
            headerTintColor: colors.text,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="detail/[id]" />
          <Stack.Screen name="plan" />
          <Stack.Screen name="runs/index" />
          <Stack.Screen name="runs/[id]" />
          <Stack.Screen name="run" options={mapPage} />
          <Stack.Screen name="map/[id]" options={mapPage} />
        </Stack>
      </StoreProvider>
    </ThemeProvider>
  );
}
