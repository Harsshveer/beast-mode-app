import { AccessoryWidgetBackground, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { containerBackground, font } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { TestWidgetProps } from './TestHomeWidget';

const TestLockWidget = (props: TestWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  if (environment.widgetFamily === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" modifiers={[containerBackground('#00000000', 'widget')]}>
        <Text modifiers={[font({ size: 13, weight: 'semibold' })]}>Beast Mode Test</Text>
        <Text modifiers={[font({ size: 20, weight: 'bold' })]}>{`Count ${props.count}`}</Text>
        <Text modifiers={[font({ size: 12 })]}>{props.linked ? 'Linked to app' : 'Not linked yet'}</Text>
      </VStack>
    );
  }
  return (
    <ZStack modifiers={[containerBackground('#00000000', 'widget')]}>
      <AccessoryWidgetBackground />
      <VStack spacing={0}>
        <Text modifiers={[font({ size: 20, weight: 'bold' })]}>{String(props.count)}</Text>
        <Text modifiers={[font({ size: 9 })]}>{props.linked ? 'LINKED' : 'NO LINK'}</Text>
      </VStack>
    </ZStack>
  );
};

export default createWidget('TestLockWidget', TestLockWidget, { count: 0, linked: false });
