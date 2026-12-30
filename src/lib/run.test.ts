import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  boxOf,
  cameraOver,
  climbOf,
  clockText,
  flightAt,
  flightOf,
  isRun,
  isUseful,
  kcalOf,
  metersBetween,
  metersOf,
  movingMsOf,
  paceText,
  readGpx,
  splitsOf,
  sprintsOf,
  summaryOf,
  topSpeedOf,
  toGpx,
  type Part,
  type Point,
  type Run,
} from './run.ts';

const START = Date.UTC(2026, 11, 30, 6);
// Metres to degrees of latitude.
const north = (meters: number) => (meters / 6371008.8) * (180 / Math.PI);

// Straight north from the middle of the sea, one place each second.
const straight = (meters: number, speed: number, started = START, from = 0): Part => {
  const points: Point[] = Array.from({ length: meters / speed + 1 }, (_, s) => [
    started + s * 1000,
    10 + north(from + s * speed),
    -40,
    null,
  ]);
  return { started, ended: points.at(-1)![0], points };
};
const near = (value: number, wanted: number, off = 0.5) =>
  assert.ok(Math.abs(value - wanted) <= off, `${value} is not near ${wanted}`);

test('distance on the globe', () => {
  // Hand-checked: one degree on the equator is 111.195 km on a ball with the mean radius.
  near(metersBetween([0, 0, 0, null], [0, 0, 1, null]), 111195, 1);
  near(metersOf([straight(2500, 2.5)]), 2500);
});

test('unsure places, tiny shifts and jumps are not walked', () => {
  const at = (seconds: number, meters: number): Point => [START + seconds * 1000, 10 + north(meters), -40, null];
  assert.equal(isUseful(undefined, at(0, 0), 10), true);
  assert.equal(isUseful(undefined, at(0, 0), 65), false);
  assert.equal(isUseful(undefined, at(0, 0), null), false);
  assert.equal(isUseful(undefined, at(0, 0), -1), false);
  assert.equal(isUseful(at(0, 0), at(1, 1), 5), false);
  assert.equal(isUseful(at(0, 0), at(2, 6), 5), true);
  assert.equal(isUseful(at(0, 0), at(2, 100), 5), false);
  assert.equal(isUseful(at(5, 0), at(5, 10), 5), false);
});

test('a break adds no time and no distance', () => {
  const first = straight(1000, 2.5);
  const second = straight(500, 2.5, first.ended! + 600000, 1300);
  near(metersOf([first, second]), 1500);
  assert.equal(movingMsOf([first, second], 0), 600000);
  assert.equal(movingMsOf([first, { ...second, ended: null }], second.started + 5000), 405000);
});

test('kilometre times add up to the whole run', () => {
  const first = straight(1500, 2.5);
  const second = straight(1000, 5, first.ended! + 60000, 1500);
  const splits = splitsOf([first, second]);
  assert.deepEqual(
    splits.map(({ km, meters }) => [km, Math.round(meters)]),
    [
      [1, 1000],
      [2, 1000],
      [3, 500],
    ],
  );
  near(splits[0].ms, 400000, 500);
  near(splits[1].ms, 300000, 500);
  near(
    splits.reduce((sum, { ms }) => sum + ms, 0),
    movingMsOf([first, second], 0),
    1,
  );
  assert.deepEqual(splitsOf([{ started: START, ended: START + 5000, points: [] }]), []);
});

test('shaking heights are no climb, a hill is', () => {
  const heights = (alt: (i: number) => number): Part => ({
    ...straight(200, 2),
    points: straight(200, 2).points.map(([t, lat, lon], i) => [t, lat, lon, alt(i)]),
  });
  assert.equal(climbOf([heights((i) => 200 + (i % 2))]), 0);
  near(climbOf([heights((i) => 200 + i * 0.5)]), 48, 3);
  assert.equal(climbOf([heights((i) => 200 - i * 0.5)]), 0);
  assert.equal(climbOf([straight(200, 2)]), 0);
});

test('calories follow the ACSM formula', () => {
  // 5 km in 30 minutes with 70 kg: (0.2 * 5000 + 3.5 * 30) * 70 * 5 / 1000 = 386.75
  assert.equal(kcalOf({ sport: 'run', meters: 5000, movingMs: 1800000 }, 70), 387);
  assert.equal(kcalOf({ sport: 'walk', meters: 5000, movingMs: 3600000 }, 70), 249);
  assert.equal(kcalOf({ sport: 'run', meters: 0, movingMs: 0 }, 70), 0);
});

test('times are written the usual way', () => {
  assert.equal(paceText(5000, 1800000), '6:00');
  assert.equal(paceText(1000, 359700), '6:00');
  assert.equal(paceText(5, 1800000), '–');
  assert.equal(paceText(0, 0), '–');
  assert.equal(clockText(0), '0:00');
  assert.equal(clockText(3725999), '1:02:05');
});

const run: Run = {
  ...{ sport: 'run', source: 'app', weightKg: 70 },
  parts: [straight(1000, 2.5), straight(500, 2.5, START + 1000000, 1000)],
};

test('a run survives the trip through a GPX file', () => {
  const back = readGpx(toGpx(run));
  assert.deepEqual([back.sport, back.source, back.weightKg, back.parts.length], ['run', 'file', null, 2]);
  assert.equal(back.parts[0].points.length, run.parts[0].points.length);
  near(metersOf(back.parts), 1500, 3);
  assert.equal(movingMsOf(back.parts, 0), movingMsOf(run.parts, 0));
  assert.equal(readGpx(toGpx({ ...run, sport: 'walk' })).sport, 'walk');
  assert.ok(isRun(back));
});

test('a GPX file in the form Strava writes', () => {
  const file = `<?xml version="1.0" encoding="UTF-8"?>
<gpx creator="StravaGPX" version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
 <metadata><time>2026-12-30T06:00:00Z</time></metadata>
 <trk><name>Morning Run</name><type>running</type><trkseg>
   <trkpt lat="10.0000000" lon="-40.0000000">
    <ele>12.4</ele>
    <time>2026-12-30T06:00:00Z</time>
    <extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>120</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions>
   </trkpt>
   <trkpt lon='-40.0' lat='10.0001'><ele>12.6</ele><time>2026-12-30T06:00:04Z</time></trkpt>
   <trkpt lat="10.0002" lon="-40.0"><ele>12.6</ele><time>2026-12-30T06:10:00Z</time></trkpt>
   <trkpt lat="10.0003" lon="-40.0"><time>2026-12-30T06:10:04Z</time></trkpt>
 </trkseg></trk></gpx>`;
  const { parts, sport } = readGpx(file);
  assert.equal(sport, 'run');
  assert.deepEqual(
    parts.map(({ started, ended, points }) => [started - START, ended! - START, points.length]),
    [
      [0, 4000, 2],
      [600000, 604000, 2],
    ],
    'ten minutes without a place is a break',
  );
  assert.deepEqual(parts[1].points[1], [START + 604000, 10.0003, -40, null]);
});

test('files without a real run are refused', () => {
  assert.throws(() => readGpx('hello'), /not a GPX file/);
  assert.throws(() => readGpx('<gpx><trk><trkseg></trkseg></trk></gpx>'), /no run/);
  const noTimes = '<gpx><trkseg><trkpt lat="1" lon="1"></trkpt><trkpt lat="1.1" lon="1"></trkpt></trkseg></gpx>';
  assert.throws(() => readGpx(noTimes), /no run/);
  assert.throws(() => readGpx(toGpx(run).replaceAll(/lat="[^"]*"/g, 'lat="200"')), /no run/);
});

test('damaged runs are refused', () => {
  assert.ok(isRun(run));
  const [part] = run.parts;
  const bad = [
    null,
    {},
    { ...run, parts: [] },
    { ...run, sport: 'swim' },
    { ...run, weightKg: 'x' },
    { ...run, parts: [{ ...part, ended: null }] },
    { ...run, parts: [part, part] },
    { ...run, parts: [{ ...part, points: [[START, 91, 0, null]] }] },
    { ...run, parts: [{ ...part, points: part.points.toReversed() }] },
    { ...run, parts: [null] },
  ];
  for (const value of bad) assert.equal(isRun(value), false);
});

test('the summary fits a list', () => {
  const { meters, movingMs, started, shape } = summaryOf(run);
  assert.deepEqual([meters, movingMs, started], [1500, 600000, START]);
  assert.ok(shape.flat().length < 90);
  assert.ok(shape.flat().every(([x, y]) => x >= 0 && x <= 100 && y >= 0 && y <= 100));
  const empty = summaryOf({ ...run, parts: [{ started: START, ended: START + 9000, points: [] }] });
  assert.deepEqual([empty.meters, empty.movingMs, empty.climb, empty.shape], [0, 9000, 0, []]);
});

test('the camera flies along the way and turns the short way', () => {
  const stops = flightOf(run.parts);
  assert.ok(stops.length >= 6);
  for (const { heading } of stops) near(Math.min(heading, 360 - heading), 0, 0.01);
  const at = flightAt(stops, 0.5);
  near(at.center.latitude, (stops[0].latitude + stops[1].latitude) / 2, 1e-9);
  const turning = [
    { latitude: 0, longitude: 0, heading: 350 },
    { latitude: 0, longitude: 0, heading: 10 },
  ];
  near(flightAt(turning, 0.5).heading, 0, 0.001);
  assert.deepEqual(flightAt(turning, 1).heading, 10);
  assert.deepEqual(flightOf([]), []);
  const box = boxOf(run.parts)!;
  near((box.north - box.south) / north(1500), 1, 0.001);
  assert.ok(cameraOver(box, 1, 0).altitude > cameraOver(box, 1, 60).altitude);
  assert.equal(boxOf([]), null);
});

// One place each second, straight on, with these speeds in metres a second.
const atSpeeds = (speeds: number[], shake: (i: number) => number = () => 0): Part => {
  let meters = 0;
  const points: Point[] = [0, ...speeds].map((speed, i) => {
    meters += speed;
    return [START + i * 1000, 10 + north(meters + shake(i)), -40, null];
  });
  return { started: START, ended: points.at(-1)![0], points };
};
const times = (count: number, speed: number): number[] => Array(count).fill(speed);
const JOG = times(30, 2.5);

test('sprints are counted, jogging is not', () => {
  assert.deepEqual(sprintsOf([]), []);
  assert.deepEqual(sprintsOf([atSpeeds(JOG)]), []);
  assert.deepEqual(sprintsOf([atSpeeds(times(300, 4))]), [], 'a fast run at 14 km/h is no sprint');
  const part = atSpeeds([...JOG, ...times(8, 6.5), ...JOG, ...times(5, 7), ...JOG]);
  const [first, second, ...more] = sprintsOf([part]);
  assert.equal(more.length, 0);
  assert.deepEqual([first.started, first.ms, second.ms], [START + 30000, 8000, 5000]);
  near(first.meters, 52);
  near(first.top, 6.5, 0.01);
  near(topSpeedOf([part]), 7, 0.01);
});

test('a GPS jump or a very short burst is no sprint, a small dip does not split one', () => {
  assert.deepEqual(sprintsOf([atSpeeds([...JOG, 12, ...JOG, 11, 11, ...JOG])]), []);
  assert.equal(sprintsOf([atSpeeds([...JOG, ...times(5, 6), 4, 4, 4, ...times(5, 6), ...JOG])]).length, 1);
  assert.equal(sprintsOf([atSpeeds([...JOG, ...times(5, 6), ...times(4, 1), ...times(5, 6), ...JOG])]).length, 2);
});

test('shaking places change neither count', () => {
  // About a metre off, back and forth, as a phone does under open sky.
  const shake = (i: number) => Math.sin(i * 1.9) * 0.6 + Math.sin(i * 0.7) * 0.8;
  assert.equal(sprintsOf([atSpeeds(times(600, 2.8), shake)]).length, 0);
  const set = Array.from({ length: 6 }, () => [...JOG, ...times(9, 6)]).flat();
  assert.equal(sprintsOf([atSpeeds([...set, ...JOG], shake)]).length, 6);
});

test('a sprint is counted while the run still goes on, and a break ends it', () => {
  const going = { ...atSpeeds([...JOG, ...times(5, 6)]), ended: null };
  assert.equal(sprintsOf([going]).length, 1);
  const second = straight(60, 6, START + 100000, 500);
  assert.equal(sprintsOf([going, second]).length, 2);
});
