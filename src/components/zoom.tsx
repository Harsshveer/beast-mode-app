import { Link, useRouter, type Href } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Squish } from './motion';
import { colors } from '@/theme';

type Props = {
  href: Href;
  // What a screen reader calls the arrow. Only for cards that have buttons of their own inside.
  label?: string;
  arrow?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

// Grows into the page behind it when tapped, with Apple's own zoom.
export function Zoom({ href, label, arrow = true, style, children }: Props) {
  const router = useRouter();
  return (
    <Link href={href} asChild>
      <Link.AppleZoom>
        <Squish accessible={!label} accessibilityRole="button" style={StyleSheet.flatten(style)}>
          {children}
          {arrow && (
            <View
              pointerEvents="none"
              style={styles.arrow}
              {...(label && {
                accessible: true,
                accessibilityRole: 'button',
                accessibilityLabel: label,
                onAccessibilityTap: () => router.push(href),
              })}
            >
              <SymbolView name="chevron.right" size={13} weight="semibold" tintColor={colors.muted} />
            </View>
          )}
        </Squish>
      </Link.AppleZoom>
    </Link>
  );
}

const styles = StyleSheet.create({
  arrow: { position: 'absolute', top: 14, right: 14, width: 16, height: 16, alignItems: 'center' },
});
