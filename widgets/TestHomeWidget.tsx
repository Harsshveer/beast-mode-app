import { Button, Text, VStack } from '@expo/ui/swift-ui';
import { buttonStyle, containerBackground, font, foregroundStyle, tint } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';

export type TestWidgetProps = {
  count: number;
  // false until the app has written to the storage it shares with the widgets
  linked: boolean;
};

const TestHomeWidget = (props: TestWidgetProps) => {
  'widget';
  // Constants must stay inside this function: only its body is sent to the widget.
  const gold = '#D4AF37';
  return (
    <VStack spacing={2} modifiers={[containerBackground('#000000', 'widget')]}>
      <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(gold)]}>BEAST MODE TEST</Text>
      <Text modifiers={[font({ size: 34, weight: 'bold' }), foregroundStyle('#FFFFFF')]}>{String(props.count)}</Text>
      <Text modifiers={[font({ size: 11 }), foregroundStyle('#BBBBBB')]}>
        {props.linked ? 'Linked to app' : 'Not linked yet'}
      </Text>
      <Button
        label="+1"
        target="add"
        onPress={() => ({ count: props.count + 1, linked: props.linked })}
        modifiers={[buttonStyle('bordered'), tint(gold)]}
      />
    </VStack>
  );
};

export default createWidget('TestHomeWidget', TestHomeWidget, { count: 0, linked: false });
