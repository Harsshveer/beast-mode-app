import {
  AccessoryWidgetBackground,
  Background,
  Button,
  Capsule,
  Circle,
  Gauge,
  HStack,
  Image,
  Link,
  ProgressView,
  Spacer,
  Text,
  VStack,
  ZStack,
} from '@expo/ui/swift-ui';
import {
  accessibilityElement,
  accessibilityHidden,
  accessibilityLabel,
  aspectRatio,
  background,
  buttonStyle,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  gaugeStyle,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  offset,
  opacity,
  padding,
  resizable,
  rotationEffect,
  shapes,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import type { WidgetEnvironment } from 'expo-widgets';
import type { ReactElement } from 'react';
import type { SFSymbol } from 'sf-symbols-typescript';

import type { ItemId } from '@/lib/checklist';
import type { WidgetProps, WidgetTap } from '@/lib/widget-data';

// widgetName and showsContainerBackground come from the native side (patches/expo-widgets adds the name).
type Environment = WidgetEnvironment & { widgetName?: string; showsContainerBackground?: boolean };

// One layout for all widgets and sizes. Only the inside of this function is sent to the widget, as text,
// so everything it uses has to be in here. Colours are #RRGGBB or #RRGGBBAA.
export const BeastWidget = (props: WidgetProps, environment: Environment) => {
  'widget';

  // ----- What to show -----
  const now = environment.date ?? new Date();
  const keyOf = (date: Date) =>
    [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join(
      '-',
    );
  const dayBefore = (ago: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago, 12);
  const today = keyOf(now);

  const live = props.live?.day === today ? props.live : undefined;
  const stepsOn = (day: string) => {
    const saved = props.days[day]?.steps;
    return day === today && live ? Math.max(live.steps, saved ?? 0) : saved;
  };
  const doneOn = (date: Date): ItemId[] => {
    const day = keyOf(date);
    const done = [...(props.days[day]?.done ?? [])];
    const add = (item: ItemId, reached: boolean) => reached && !done.includes(item) && done.push(item);
    add('workout', date.getDay() === 0);
    add('steps', day === today && (stepsOn(day) ?? 0) >= props.stepGoal);
    return done;
  };

  const steps = stepsOn(today);
  const stepPart = Math.min((steps ?? 0) / props.stepGoal, 1);
  const water = props.days[today]?.water ?? 0;
  const waterPart = Math.min(water / props.waterGoal, 1);
  const sleep = props.days[today]?.sleep;
  const sleepGoal = props.sleepGoal ?? 8;
  const pressure = props.pressure && props.pressure.day > keyOf(dayBefore(7)) ? props.pressure : undefined;
  const done = doneOn(now);

  // The app sends the streak up to one day. Later days are added here.
  let streak = props.streak.days;
  for (let ago = 6; ago >= 0; ago -= 1) {
    const date = dayBefore(ago);
    if (!props.streak.day || keyOf(date) <= props.streak.day) continue;
    if (doneOn(date).length >= props.needed) streak += 1;
    else if (ago > 0) streak = 0;
  }

  const litres = (ml: number) => String(Number((ml / 1000).toFixed(2)));
  const commas = (value: number) => value.toLocaleString('en-IN');
  const stepText = steps === undefined ? '–' : commas(steps);
  const readAt = live?.at ?? props.at;
  const clock =
    steps !== undefined && readAt
      ? `at ${new Date(readAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
      : 'Open the app';
  const minutes = Math.round((sleep ?? 0) * 60);
  const sleepText = sleep === undefined ? '–' : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  const pressureText = pressure ? `${pressure.high}/${pressure.low}` : '–';
  const pressureNote = !pressure
    ? 'Tap to add'
    : pressure.day === today
      ? 'mmHg, today'
      : pressure.day === keyOf(dayBefore(1))
        ? 'mmHg, yesterday'
        : `mmHg, ${new Date(`${pressure.day}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
  const week = props.runs.filter(({ day }) => day > keyOf(dayBefore(7)) && day <= today);
  const weekMeters = week.reduce((sum, { meters }) => sum + meters, 0);
  const weekSprints = week.reduce((sum, { sprints }) => sum + sprints, 0);

  // ----- What a tap changes -----
  const change = (day: { done: ItemId[]; water: number }, tap: WidgetTap) => ({
    days: { ...props.days, [today]: { ...props.days[today], ...day } },
    taps: [...props.taps, tap],
  });
  const drink = (ml: number) => () => {
    const total = water + ml;
    const reached = total >= props.waterGoal && !done.includes('water');
    return change({ done: reached ? [...done, 'water'] : done, water: total }, { at: Date.now(), day: today, ml });
  };
  const tick = (item: ItemId) => () => {
    const ticking = !done.includes(item);
    return change(
      { done: ticking ? [...done, item] : done.filter((other) => other !== item), water },
      { at: Date.now(), day: today, item, done: ticking },
    );
  };

  // ----- How it looks -----
  // With a tinted or clear Home Screen, iOS paints everything in one colour and only keeps how solid it is.
  const plain = environment.widgetRenderingMode !== undefined && environment.widgetRenderingMode !== 'fullColor';
  const picture = !plain && environment.showsContainerBackground !== false;
  const green = plain ? '#FFFFFF' : '#3DF070';
  // Blue is only for water.
  const blue = plain ? '#FFFFFF' : '#38B6FF';
  const white = '#FFFFFF';
  const muted = '#FFFFFFB8';
  const empty = '#D2FFE140';
  const onGreen = plain ? '#FFFFFF' : '#04140A';
  const solid = plain ? '#FFFFFF38' : '#3DF070';
  const solidBlue = plain ? '#FFFFFF38' : '#38B6FF';
  const tickedDisc = plain ? '#FFFFFF73' : '#3DF070';

  const Words = ({
    children,
    size,
    color = white,
    weight = 'regular',
  }: {
    children: string;
    size: number;
    color?: string;
    weight?: 'light' | 'regular' | 'medium' | 'semibold' | 'bold';
  }) => (
    <Text
      modifiers={[
        font({ size, weight }),
        monospacedDigit(),
        foregroundStyle(color),
        lineLimit(1),
        minimumScaleFactor(0.6),
      ]}
    >
      {children}
    </Text>
  );

  // A ring of small lines, like the gauge in the app.
  const StepRing = ({ size }: { size: number }) => {
    const lines = 48;
    const lit = Math.round(stepPart * lines);
    return (
      <ZStack
        modifiers={[
          frame({ width: size, height: size }),
          accessibilityElement('ignore'),
          accessibilityLabel(`${stepText} of ${commas(props.stepGoal)} steps`),
        ]}
      >
        {Array.from({ length: lines }, (_, i) => (
          <Capsule
            key={i}
            modifiers={[
              foregroundStyle(i < lit ? green : empty),
              frame({ width: i < lit ? 3 : 2, height: size * 0.09 }),
              offset({ y: size * -0.455 }),
              rotationEffect((i * 360) / lines),
            ]}
          />
        ))}
        <VStack spacing={0} modifiers={[frame({ width: size * 0.7 })]}>
          <Image systemName="shoeprints.fill" size={size * 0.11} color={green} />
          <Words size={size * 0.25} weight="light">
            {stepText}
          </Words>
          <Words size={size * 0.088} color={muted}>{`of ${commas(props.stepGoal)}`}</Words>
          <Words size={size * 0.08} color={muted}>
            {clock}
          </Words>
        </VStack>
      </ZStack>
    );
  };

  // One number with its name above and a line or a note below.
  const Fact = ({
    icon,
    name,
    value,
    size,
    note,
    part,
    spoken,
  }: {
    icon: SFSymbol;
    name: string;
    value: string;
    size: number;
    note?: string;
    part?: number;
    spoken: string;
  }) => (
    <VStack
      alignment="leading"
      spacing={1}
      modifiers={[frame({ maxWidth: 1000 }), accessibilityElement('ignore'), accessibilityLabel(spoken)]}
    >
      <HStack spacing={5}>
        <Image systemName={icon} size={12} color={green} />
        <Words size={13} weight="medium" color={muted}>
          {name}
        </Words>
        <Spacer />
      </HStack>
      <Words size={size} weight="light">
        {value}
      </Words>
      {part === undefined ? null : <ProgressView value={part} modifiers={[tint(green)]} />}
      {note ? (
        <Words size={12} color={muted}>
          {note}
        </Words>
      ) : null}
    </VStack>
  );
  const SleepFact = ({ size }: { size: number }) => (
    <Fact
      icon="moon.fill"
      name="Sleep"
      value={sleepText}
      size={size}
      part={sleep === undefined ? undefined : Math.min(sleep / sleepGoal, 1)}
      note={sleep === undefined ? 'Open the app' : undefined}
      spoken={sleep === undefined ? 'Sleep not known yet' : `Slept ${sleepText}`}
    />
  );
  const PressureFact = ({ size }: { size: number }) => (
    <Fact
      icon="heart.fill"
      name="Blood pressure"
      value={pressureText}
      size={size}
      note={pressureNote}
      spoken={pressure ? `Blood pressure ${pressure.high} over ${pressure.low}, ${pressureNote}` : 'Add blood pressure'}
    />
  );

  const Streak = () => (
    <HStack spacing={3} modifiers={[accessibilityElement('ignore'), accessibilityLabel(`${streak} day streak`)]}>
      <Image systemName="flame.fill" size={13} color={streak > 0 ? green : muted} />
      <Words size={14} weight="semibold">
        {String(streak)}
      </Words>
    </HStack>
  );

  const DrinkButton = ({ ml, height = 34 }: { ml: number; height?: number }) => (
    <Button
      target={`drink-${ml}`}
      onPress={drink(ml)}
      modifiers={[buttonStyle('plain'), accessibilityLabel(`Add ${ml} millilitres of water`)]}
    >
      <HStack modifiers={[frame({ maxWidth: 1000, minHeight: height }), background(solidBlue, shapes.capsule())]}>
        <Words size={14} weight="bold" color={onGreen}>{`+${ml} ml`}</Words>
      </HStack>
    </Button>
  );

  const Page = ({
    children,
    colors = ['#04140A', '#000000'],
    scene = false,
    url,
  }: {
    children: ReactElement;
    colors?: string[];
    scene?: boolean;
    url: string;
  }) => (
    <Background
      modifiers={[
        containerBackground(
          { type: 'linearGradient', colors, startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } },
          'widget',
        ),
        widgetURL(url),
      ]}
    >
      <VStack modifiers={[padding({ all: 16 }), frame({ maxWidth: 1000, maxHeight: 1000 })]}>{children}</VStack>
      <Background.Content>
        {scene && picture ? (
          // The workflow puts this picture into the widget. Without it the gradient stays.
          <Image
            assetName="WidgetScene"
            modifiers={[resizable(), aspectRatio({ contentMode: 'fill' }), accessibilityHidden()]}
          />
        ) : (
          <Spacer />
        )}
      </Background.Content>
    </Background>
  );

  const family = environment.widgetFamily;
  const small = family === 'systemSmall';

  // ----- Lock Screen -----
  if (family === 'accessoryInline') {
    return (
      <Text modifiers={[containerBackground('#00000000', 'widget'), widgetURL('beastmode:///')]}>
        {`${stepText} steps, ${litres(water)} L water`}
      </Text>
    );
  }
  if (family === 'accessoryCircular') {
    const short = steps === undefined || steps < 1000 ? stepText : `${(Math.floor(steps / 100) / 10).toFixed(1)}k`;
    return (
      <ZStack
        modifiers={[
          containerBackground('#00000000', 'widget'),
          widgetURL('beastmode:///'),
          accessibilityElement('ignore'),
          accessibilityLabel(`${stepText} steps`),
        ]}
      >
        <AccessoryWidgetBackground />
        <Gauge value={stepPart} modifiers={[gaugeStyle('circularCapacity')]} />
        <VStack spacing={0} modifiers={[frame({ width: 40 })]}>
          <Image systemName="shoeprints.fill" size={11} />
          <Words size={15} weight="semibold">
            {short}
          </Words>
        </VStack>
      </ZStack>
    );
  }
  if (family === 'accessoryRectangular') {
    return (
      <VStack
        alignment="leading"
        spacing={3}
        modifiers={[containerBackground('#00000000', 'widget'), widgetURL('beastmode:///')]}
      >
        <HStack spacing={5}>
          <Image systemName="shoeprints.fill" size={13} />
          <Words size={18} weight="semibold">
            {stepText}
          </Words>
          <Spacer />
          <Streak />
        </HStack>
        <ProgressView value={stepPart} modifiers={[tint(white)]} />
        <Words size={13} color={muted}>
          {`${litres(water)} L, ${done.length} of ${props.items.length} done`}
        </Words>
      </VStack>
    );
  }

  // ----- Water: the whole widget fills up like a glass -----
  if (environment.widgetName === 'BeastWater') {
    const layers = 40;
    const fill = Array.from({ length: layers }, (_, i) => {
      const height = 1 - i / (layers - 1);
      if (waterPart === 0 || height > waterPart) return '#03101C';
      return waterPart - height < 1 / layers ? '#38B6FF' : '#0B4F94';
    });
    const left = props.waterGoal - water;
    const amount = (
      <VStack alignment="leading" spacing={1}>
        <HStack spacing={5}>
          <Image systemName="drop.fill" size={14} color={blue} />
          <Words size={14} weight="medium">
            Water
          </Words>
          <Spacer />
        </HStack>
        <Spacer />
        <Words size={small ? 36 : 44} weight="light">{`${litres(water)} L`}</Words>
        <Words size={13} color="#FFFFFFE0">
          {left > 0 ? `${litres(left)} L left` : 'Goal reached'}
        </Words>
        {picture ? null : <ProgressView value={waterPart} modifiers={[tint(blue)]} />}
        {small ? <Spacer /> : null}
        {small ? <DrinkButton ml={250} height={32} /> : null}
      </VStack>
    );
    return (
      <Page url="beastmode:///detail/water" colors={fill}>
        {small ? (
          amount
        ) : (
          <HStack spacing={16}>
            {amount}
            <VStack spacing={10} modifiers={[frame({ width: 112 })]}>
              <DrinkButton ml={250} height={56} />
              <DrinkButton ml={500} height={56} />
            </VStack>
          </HStack>
        )}
      </Page>
    );
  }

  // ----- Run -----
  if (environment.widgetName === 'BeastRun') {
    const last = props.lastRun;
    const total = (
      <VStack alignment="leading" spacing={1}>
        <HStack spacing={5}>
          <Image systemName="figure.run" size={15} color={green} />
          <Words size={14} weight="medium">
            Run
          </Words>
          <Spacer />
        </HStack>
        <Spacer />
        <Words size={36} weight="light">{`${(weekMeters / 1000).toFixed(1)} km`}</Words>
        <Words size={13} color={muted}>
          {weekSprints ? `7 days, ${weekSprints} sprint${weekSprints === 1 ? '' : 's'}` : 'in the last 7 days'}
        </Words>
        <Spacer />
        <HStack modifiers={[frame({ maxWidth: 1000, minHeight: 32 }), background(solid, shapes.capsule())]}>
          <Words size={14} weight="bold" color={onGreen}>
            Start a run
          </Words>
        </HStack>
      </VStack>
    );
    const side = 76;
    return (
      <Page url="beastmode:///run" scene>
        {small ? (
          total
        ) : (
          <HStack spacing={20}>
            {total}
            <VStack spacing={5} modifiers={[frame({ width: 124 })]}>
              {last?.dots.length ? (
                <ZStack modifiers={[frame({ width: side + 6, height: side + 6 }), accessibilityHidden()]}>
                  {last.dots.map(([x, y], i) => (
                    <Circle
                      key={i}
                      modifiers={[
                        foregroundStyle(green),
                        frame({ width: 3.5, height: 3.5 }),
                        offset({ x: (x / 100 - 0.5) * side, y: (y / 100 - 0.5) * side }),
                      ]}
                    />
                  ))}
                </ZStack>
              ) : (
                <Image systemName="map" size={40} color={green} />
              )}
              <Words size={13} weight="medium">
                {last ? `Last: ${last.km} km` : 'Your way on a map'}
              </Words>
              {last ? <Words size={12} color={muted}>{`${last.time}, ${last.pace} /km`}</Words> : null}
            </VStack>
          </HStack>
        )}
      </Page>
    );
  }

  // ----- Today -----
  if (small) {
    return (
      <Page url="beastmode:///" scene>
        <VStack spacing={0}>
          <Fact
            icon="shoeprints.fill"
            name="Steps"
            value={stepText}
            size={30}
            part={stepPart}
            spoken={`${stepText} of ${commas(props.stepGoal)} steps`}
          />
          <Spacer />
          <SleepFact size={30} />
        </VStack>
      </Page>
    );
  }

  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
  const Header = () => (
    <HStack>
      <Words size={14} weight="medium">
        {date}
      </Words>
      <Spacer />
      <Streak />
    </HStack>
  );

  if (family === 'systemMedium') {
    return (
      <Page url="beastmode:///" scene>
        <HStack spacing={22}>
          <StepRing size={126} />
          <VStack spacing={0}>
            <Link destination="beastmode:///detail/sleep">
              <SleepFact size={26} />
            </Link>
            <Spacer />
            <Link destination="beastmode:///detail/pressure">
              <PressureFact size={26} />
            </Link>
          </VStack>
        </HStack>
      </Page>
    );
  }

  return (
    <Page url="beastmode:///" scene>
      <VStack spacing={0}>
        <Header />
        <Spacer />
        <HStack spacing={20}>
          <StepRing size={122} />
          <VStack alignment="leading" spacing={8}>
            <VStack alignment="leading" spacing={0}>
              <HStack spacing={5}>
                <Image systemName="drop.fill" size={13} color={blue} />
                <Words size={14} weight="medium">
                  Water
                </Words>
                <Spacer />
              </HStack>
              <Words size={30} weight="light">{`${litres(water)} L`}</Words>
              <Words size={12} color={muted}>{`of ${litres(props.waterGoal)} L`}</Words>
            </VStack>
            <HStack spacing={8}>
              <DrinkButton ml={250} />
              <DrinkButton ml={500} />
            </HStack>
          </VStack>
        </HStack>
        <Spacer />
        <HStack spacing={20}>
          <Link destination="beastmode:///detail/sleep">
            <SleepFact size={22} />
          </Link>
          <Link destination="beastmode:///detail/pressure">
            <PressureFact size={22} />
          </Link>
        </HStack>
        <Spacer />
        <HStack spacing={0}>
          {props.items.flatMap(({ id, icon, title }, i) => {
            const ticked = done.includes(id);
            const label = (
              <Image
                systemName={icon as SFSymbol}
                size={15}
                color={ticked ? onGreen : plain ? muted : white}
                modifiers={[
                  frame({ width: 36, height: 36 }),
                  background(ticked ? (id === 'water' && !plain ? blue : tickedDisc) : '#D2FFE126', shapes.circle()),
                ]}
              />
            );
            return [
              i > 0 ? <Spacer key={`gap-${id}`} minLength={0} /> : null,
              <Button
                key={id}
                target={`tick-${id}`}
                onPress={tick(id)}
                modifiers={[buttonStyle('plain'), accessibilityLabel(`${title}, ${ticked ? 'done' : 'not done'}`)]}
              >
                {label}
              </Button>,
            ];
          })}
        </HStack>
        <Spacer />
        <HStack spacing={12}>
          <HStack spacing={0}>
            {[6, 5, 4, 3, 2, 1, 0].flatMap((ago) => {
              const day = dayBefore(ago);
              const part = doneOn(day).length / props.items.length;
              return [
                ago < 6 ? <Spacer key={`gap-${ago}`} minLength={0} /> : null,
                <VStack key={ago} spacing={3}>
                  <ZStack modifiers={[frame({ width: 8, height: 26 })]} alignment="bottom">
                    <Capsule modifiers={[foregroundStyle(empty), frame({ width: 8, height: 26 })]} />
                    <Capsule
                      modifiers={[foregroundStyle(green), frame({ width: 8, height: Math.max(part * 26, 0.01) })]}
                    />
                  </ZStack>
                  <Words size={10} color={ago ? muted : white} weight={ago ? 'regular' : 'bold'}>
                    {'SMTWTFS'[day.getDay()]}
                  </Words>
                </VStack>,
              ];
            })}
          </HStack>
          <Link destination="beastmode:///run">
            <HStack spacing={6} modifiers={[frame({ width: 132, height: 38 }), background(solid, shapes.capsule())]}>
              <Image systemName="figure.run" size={15} color={onGreen} />
              <Words size={14} weight="bold" color={onGreen}>
                Start a run
              </Words>
            </HStack>
          </Link>
        </HStack>
      </VStack>
    </Page>
  );
};
