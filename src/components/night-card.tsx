import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Facts } from './facts';
import { GlassCard } from './glass-card';
import { Hypnogram, STAGE_NAMES } from './hypnogram';
import { MainButton } from './main-button';
import { addDays, toDate } from '@/lib/days';
import type { Fact } from '@/lib/details';
import { hoursText, SLEEP_GOAL_HOURS } from '@/lib/health';
import { clock, nightFacts, sleepHabits, spanText, type Night, type Nights, type Stage } from '@/lib/sleep';
import { colors, stageColors, type } from '@/theme';

// Common for healthy sleepers. Only a guide: a ring guesses these, and every night is different.
const COMMON: Partial<Record<Stage, string>> = { deep: '15 to 25%', rem: '20 to 25%', light: '45 to 60%' };
const DOES: Partial<Record<Stage, string>> = {
  deep: 'Repairs muscles and body',
  rem: 'Memory, learning and dreams',
  light: 'Most of every night',
  asleep: 'Your ring did not say which kind',
};
const percent = (share: number) => `${Math.round(share * 100)}%`;

// Everything about one night: when, how deep, how often awake, and the heart during it.
export function NightCard({ night }: { night: Night | undefined }) {
  const facts = nightFacts(night);
  if (!night || !facts) {
    return (
      <GlassCard style={styles.card}>
        <Text style={type.title}>This night</Text>
        <Text style={type.body}>
          Only the total is saved for this night. Press Sync now on the Body page to get the times and the kinds of
          sleep.
        </Text>
      </GlassCard>
    );
  }
  const { heart, naps } = facts;
  const more: Fact[] = [
    { label: 'In bed', value: spanText(facts.to - facts.from) },
    { label: 'Asleep while in bed', value: percent(facts.share) },
    { label: 'Woke up', value: facts.wakeUps === 1 ? 'Once' : `${facts.wakeUps} times` },
    { label: 'Awake in between', value: spanText(facts.awake) },
    { label: 'Longest without waking', value: spanText(facts.longest) },
    ...(facts.fellAsleep > facts.from
      ? [{ label: 'Time to fall asleep', value: spanText(facts.fellAsleep - facts.from) }]
      : []),
    ...(heart
      ? [
          { label: 'Lowest heart rate', value: `${heart.lowest[1]} at ${clock(heart.lowest[0])}` },
          { label: 'Average heart rate', value: `${heart.average} bpm` },
        ]
      : []),
    ...naps.map(([start, end]) => ({ label: `Nap at ${clock(start)}`, value: spanText(end - start) })),
  ];
  return (
    <GlassCard style={styles.card}>
      <View style={styles.times}>
        <View accessible style={styles.time}>
          <Text style={type.small}>Fell asleep</Text>
          <Text style={type.number}>{clock(facts.fellAsleep)}</Text>
        </View>
        <View accessible style={styles.time}>
          <Text style={type.small}>Woke up</Text>
          <Text style={type.number}>{clock(facts.wokeUp)}</Text>
        </View>
      </View>
      <Hypnogram facts={facts} beats={night.beats} heart />
      {facts.stages.map(({ stage, time, share, blocks, longest }) => (
        <View key={stage} accessible style={styles.stage}>
          <View style={styles.line}>
            <View style={[styles.dot, { backgroundColor: stageColors[stage] }]} />
            <Text style={[type.title, styles.name]}>{STAGE_NAMES[stage]}</Text>
            <Text style={[type.title, styles.value]}>{spanText(time)}</Text>
            <Text style={[type.body, styles.share]}>{percent(share)}</Text>
          </View>
          <Text style={type.small}>
            {DOES[stage]}
            {COMMON[stage] && `. Common: ${COMMON[stage]}`}
          </Text>
          <Text style={type.small}>
            {blocks === 1 ? '' : `${blocks} times, longest `}
            {clock(longest[0])} to {clock(longest[1])}
          </Text>
        </View>
      ))}
      <Facts facts={more} />
      {!facts.staged && (
        <Text style={type.small}>Apple Health has no deep, light or REM for this night, only when you slept.</Text>
      )}
    </GlassCard>
  );
}

const SHORT = 8;

// The night as a list: from when to when, and what.
export function SleepTimelineCard({ night }: { night: Night }) {
  const [open, setOpen] = useState(false);
  const facts = nightFacts(night);
  if (!facts) return null;
  const rows = open ? facts.parts : facts.parts.slice(0, SHORT);
  return (
    <GlassCard style={styles.list}>
      <Text style={type.title}>Hour by hour</Text>
      {rows.map(([start, end, stage]) => (
        <View key={start} accessible style={styles.line}>
          <Text style={[type.body, styles.span]}>
            {clock(start)} – {clock(end)}
          </Text>
          <View style={[styles.dot, { backgroundColor: stageColors[stage] }]} />
          <Text style={[type.body, styles.what]}>{STAGE_NAMES[stage]}</Text>
          <Text style={[type.small, styles.value]}>{spanText(end - start)}</Text>
        </View>
      ))}
      {facts.parts.length > SHORT && (
        <MainButton
          label={open ? 'Show less' : `Show all ${facts.parts.length}`}
          outline
          onPress={() => setOpen(!open)}
        />
      )}
    </GlassCard>
  );
}

const HOUR = 3600000;

// The last 7 nights under each other, so that a regular bedtime makes a straight edge.
export function SleepHabitsCard({ nights, today }: { nights: Nights; today: string }) {
  const days = [0, 1, 2, 3, 4, 5, 6].map((back) => addDays(today, -back));
  const habits = sleepHabits(nights, days, SLEEP_GOAL_HOURS);
  if (!habits) return null;
  const rows = days.map((day) => {
    const facts = nightFacts(nights[day]);
    // Hours after 18:00 of the evening before.
    const zero = toDate(day).setHours(0, 0, 0, 0) - 6 * HOUR;
    return { day, facts, start: facts && (facts.fellAsleep - zero) / HOUR, end: facts && (facts.wokeUp - zero) / HOUR };
  });
  const known = rows.flatMap(({ start, end }) => (start === null || end === null ? [] : [[start, end]]));
  const left = Math.floor(Math.min(...known.map(([start]) => start)));
  const right = Math.ceil(Math.max(...known.map(([, end]) => end)));
  const at = (hours: number) => ((hours - left) / (right - left)) * 100;
  const name = (hours: number) => `${String((hours + 18) % 24).padStart(2, '0')}:00`;
  return (
    <GlassCard style={styles.card}>
      <Text style={type.title}>Last 7 nights</Text>
      <View style={styles.list}>
        {rows.map(({ day, facts, start, end }) => (
          <View key={day} accessible style={styles.line}>
            <Text style={[type.small, styles.weekday]}>
              {toDate(day).toLocaleDateString('en-GB', { weekday: 'short' })}
            </Text>
            <View style={styles.track}>
              {start !== null && end !== null && (
                <View style={[styles.night, { left: `${at(start)}%`, width: `${at(end) - at(start)}%` }]} />
              )}
            </View>
            <Text style={[type.small, styles.slept]}>{facts ? spanText(facts.asleep) : '–'}</Text>
          </View>
        ))}
        <View style={styles.line}>
          <Text style={styles.weekday} />
          <View style={styles.ends}>
            <Text style={type.small}>{name(left)}</Text>
            <Text style={type.small}>{name(right)}</Text>
          </View>
          <Text style={styles.slept} />
        </View>
      </View>
      <Facts
        facts={[
          { label: 'Average sleep', value: hoursText(habits.average) },
          { label: `Missing to ${SLEEP_GOAL_HOURS}h`, value: hoursText(habits.missing) },
          { label: 'Usual time asleep', value: habits.bedtime },
          { label: 'Usual wake-up', value: habits.wakeTime },
          ...(habits.nights > 1 ? [{ label: 'Bedtime moves by', value: spanText(habits.spread * 60000) }] : []),
          { label: `For ${SLEEP_GOAL_HOURS}h, asleep by`, value: habits.sleepBy },
        ]}
      />
      {habits.nights < 7 && (
        <Text style={type.small}>
          From {habits.nights} {habits.nights === 1 ? 'night' : 'nights'} so far.
        </Text>
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 18 },
  list: { gap: 10 },
  times: { flexDirection: 'row' },
  time: { flex: 1, gap: 2 },
  stage: { gap: 3 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  name: { flex: 1 },
  what: { flex: 1, color: colors.text },
  value: { fontVariant: ['tabular-nums'] },
  share: { width: 44, textAlign: 'right', fontVariant: ['tabular-nums'] },
  span: { width: 116, fontVariant: ['tabular-nums'] },
  weekday: { width: 34 },
  track: { flex: 1, height: 14, borderRadius: 7, backgroundColor: 'rgba(210,255,225,0.08)' },
  night: { position: 'absolute', height: 14, borderRadius: 7, backgroundColor: colors.green },
  slept: { width: 62, textAlign: 'right', fontVariant: ['tabular-nums'] },
  ends: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
});
