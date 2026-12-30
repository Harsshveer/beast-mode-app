import { isDay, toDay } from './days.ts';

export const SPORTS = ['run', 'walk'] as const;
export type Sport = (typeof SPORTS)[number];

// One place on the way: time in milliseconds, latitude, longitude, height in metres.
export type Point = [t: number, lat: number, lon: number, alt: number | null];
// A run is cut into parts by its breaks. The part still being recorded has no end yet.
export type Part = { started: number; ended: number | null; points: Point[] };
export type Run = { sport: Sport; source: 'app' | 'file'; weightKg: number | null; parts: Part[] };
// What lists and totals need, so that thousands of points are only read on the page of one run.
export type RunSummary = {
  id: number;
  sport: Sport;
  source: Run['source'];
  weightKg: number | null;
  started: number;
  movingMs: number;
  meters: number;
  climb: number;
  sprints: number;
  shape: [x: number, y: number][][];
};

const isNumber = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && value >= min && value <= max;

const RADIUS = 6371008.8;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function metersBetween([, latA, lonA]: Point, [, latB, lonB]: Point): number {
  const a =
    Math.sin(radians(latB - latA) / 2) ** 2 +
    Math.cos(radians(latA)) * Math.cos(radians(latB)) * Math.sin(radians(lonB - lonA) / 2) ** 2;
  return 2 * RADIUS * Math.asin(Math.min(Math.sqrt(a), 1));
}

const MAX_ERROR = 30;
const MIN_STEP = 3;
const MAX_SPEED = 12;

// GPS jumps around, most of all between buildings. Unsure places, tiny shifts and impossible jumps are not walked.
export function isUseful(last: Point | undefined, next: Point, error: number | null): boolean {
  if (error === null || error < 0 || error > MAX_ERROR) return false;
  if (!last) return true;
  const seconds = (next[0] - last[0]) / 1000;
  const meters = metersBetween(last, next);
  return seconds > 0 && meters >= MIN_STEP && meters / seconds <= MAX_SPEED;
}

export const movingMsOf = (parts: Part[], now: number) =>
  parts.reduce((sum, { started, ended }) => sum + Math.max((ended ?? now) - started, 0), 0);

const metersOfPart = ({ points }: Part) =>
  points.reduce((sum, point, i) => (i ? sum + metersBetween(points[i - 1], point) : 0), 0);
export const metersOf = (parts: Part[]) => parts.reduce((sum, part) => sum + metersOfPart(part), 0);

const SMOOTH = 5;
const MIN_CLIMB = 3;

// Metres climbed. Heights from GPS shake, so they are smoothed first and small changes are left out.
export function climbOf(parts: Part[]): number {
  let climb = 0;
  for (const { points } of parts) {
    const heights = points.flatMap(([, , , alt]) => (alt === null ? [] : [alt]));
    let low: number | undefined;
    for (let i = 0; i + SMOOTH <= heights.length; i += 1) {
      const height = heights.slice(i, i + SMOOTH).reduce((sum, one) => sum + one, 0) / SMOOTH;
      if (low === undefined || height < low) low = height;
      else if (height - low >= MIN_CLIMB) {
        climb += height - low;
        low = height;
      }
    }
  }
  return climb;
}

export type Split = { km: number; meters: number; ms: number };

// The time for each kilometre, breaks left out. The last one is usually shorter than a kilometre.
export function splitsOf(parts: Part[]): Split[] {
  const splits: Split[] = [];
  let meters = 0;
  let ms = 0;
  for (const { started, ended, points } of parts) {
    let last: Point | undefined;
    for (const point of points) {
      let step = last ? metersBetween(last, point) : 0;
      let time = point[0] - (last?.[0] ?? started);
      while (meters + step >= 1000) {
        const share = (1000 - meters) / step;
        ms += time * share;
        splits.push({ km: splits.length + 1, meters: 1000, ms });
        step *= 1 - share;
        time *= 1 - share;
        meters = 0;
        ms = 0;
      }
      meters += step;
      ms += time;
      last = point;
    }
    if (ended !== null) ms += Math.max(ended - (last?.[0] ?? started), 0);
  }
  if (meters >= 10) splits.push({ km: splits.length + 1, meters, ms });
  return splits;
}

// Metres a second. 16 km/h is far above jogging, and slow enough for a beginner's sprint.
export const SPRINT_SPEED = 16 / 3.6;
const STILL_SPRINTING = 13 / 3.6;
export const SPRINT_MS = 3000;
const AROUND = 2;

export type Sprint = { started: number; ms: number; meters: number; top: number };

// The speed from each place to the next. Taking the middle one of five neighbours removes single GPS jumps
// and still keeps the start and the end of a sprint where they were.
function speedsOf({ points }: Part): number[] {
  const steps = points
    .slice(1)
    .map((point, i) => (metersBetween(points[i], point) / Math.max(point[0] - points[i][0], 1)) * 1000);
  return steps.map((_, i) => {
    const near = steps.slice(Math.max(i - AROUND, 0), i + AROUND + 1).sort((a, b) => a - b);
    return near[Math.floor((near.length - 1) / 2)];
  });
}

export const topSpeedOf = (parts: Part[]) => parts.reduce((top, part) => Math.max(top, ...speedsOf(part)), 0);

// Fast stretches: at least 3 seconds at sprint speed. Slowing down a little in the middle does not make it two.
export function sprintsOf(parts: Part[]): Sprint[] {
  const sprints: Sprint[] = [];
  for (const part of parts) {
    let sprint: (Sprint & { fastMs: number }) | null = null;
    const close = () => {
      if (sprint && sprint.fastMs >= SPRINT_MS) {
        const { started, ms, meters, top } = sprint;
        sprints.push({ started, ms, meters, top });
      }
      sprint = null;
    };
    speedsOf(part).forEach((speed, i) => {
      const [from, to] = [part.points[i], part.points[i + 1]];
      if (speed < (sprint ? STILL_SPRINTING : SPRINT_SPEED)) {
        close();
        return;
      }
      const ms = to[0] - from[0];
      sprint ??= { started: from[0], ms: 0, meters: 0, top: 0, fastMs: 0 };
      sprint.ms += ms;
      sprint.meters += metersBetween(from, to);
      sprint.top = Math.max(sprint.top, speed);
      if (speed >= SPRINT_SPEED) sprint.fastMs += ms;
    });
    close();
  }
  return sprints;
}

export const sprintText = (count: number) => `${count} ${count === 1 ? 'sprint' : 'sprints'}`;
export const speedText = (metersPerSecond: number) => `${(metersPerSecond * 3.6).toFixed(1)} km/h`;

// ACSM's formula for the energy of running and walking on flat ground. It is an estimate.
export function kcalOf({ sport, meters, movingMs }: Pick<RunSummary, 'sport' | 'meters' | 'movingMs'>, kg: number) {
  const oxygen = (sport === 'run' ? 0.2 : 0.1) * meters + 3.5 * (movingMs / 60000);
  return Math.round((oxygen * kg * 5) / 1000);
}

// Minutes and seconds for a kilometre. Too short a way gives nonsense, so then there is none.
export function paceText(meters: number, ms: number): string {
  const seconds = Math.round(ms / meters);
  if (meters < 20 || seconds >= 3600) return '–';
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function clockText(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  const two = (value: number) => String(value).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

export const kmText = (meters: number) => (meters / 1000).toFixed(2);

export type Box = { north: number; south: number; east: number; west: number };

export function boxOf(parts: Part[]): Box | null {
  const points = parts.flatMap((part) => part.points);
  if (!points.length) return null;
  const box: Box = { north: -90, south: 90, east: -180, west: 180 };
  for (const [, lat, lon] of points) {
    box.north = Math.max(box.north, lat);
    box.south = Math.min(box.south, lat);
    box.east = Math.max(box.east, lon);
    box.west = Math.min(box.west, lon);
  }
  return box;
}

export type Stop = { latitude: number; longitude: number; heading: number };

// Evenly spaced places for a camera that flies along the way and looks ahead.
export function flightOf(parts: Part[]): Stop[] {
  const points = parts.flatMap((part) => part.points);
  const total = metersOf(parts);
  if (points.length < 2 || total < 50) return [];
  const step = total / Math.min(Math.max(Math.round(total / 120), 6), 60);
  const places: Point[] = [points[0]];
  let since = 0;
  for (let i = 1; i < points.length; i += 1) {
    since += metersBetween(points[i - 1], points[i]);
    if (since < step) continue;
    places.push(points[i]);
    since = 0;
  }
  if (places.length < 2) places.push(points.at(-1)!);
  let heading = 0;
  return places.map((place, i) => {
    const next = places[Math.min(i + 2, places.length - 1)];
    if (next !== place) heading = headingTo(place, next);
    return { latitude: place[1], longitude: place[2], heading };
  });
}

// Where the camera is `at` stops into the flight. It turns the short way round.
export function flightAt(stops: Stop[], at: number) {
  const i = Math.min(Math.max(Math.floor(at), 0), stops.length - 2);
  const [from, to] = [stops[i], stops[i + 1]];
  const share = Math.min(Math.max(at - i, 0), 1);
  const turn = ((to.heading - from.heading + 540) % 360) - 180;
  return {
    center: {
      latitude: from.latitude + (to.latitude - from.latitude) * share,
      longitude: from.longitude + (to.longitude - from.longitude) * share,
    },
    heading: (from.heading + turn * share + 360) % 360,
  };
}

// Apple's map camera sees about 30 degrees from top to bottom.
const SEES = 2 * Math.tan(radians(15));

// A camera high enough to see the whole way in a view that is `aspect` times as wide as it is high.
export function cameraOver({ north, south, east, west }: Box, aspect: number, pitch: number) {
  const center = { latitude: (north + south) / 2, longitude: (east + west) / 2 };
  const high = radians(north - south) * RADIUS;
  const wide = radians(east - west) * RADIUS * Math.cos(radians(center.latitude));
  const away = (Math.max(high, wide / aspect, 200) * 1.4) / SEES;
  return { center, pitch, heading: 0, altitude: away * Math.cos(radians(pitch)) };
}

function headingTo([, latA, lonA]: Point, [, latB, lonB]: Point): number {
  const [a, b, turn] = [radians(latA), radians(latB), radians(lonB - lonA)];
  const angle = Math.atan2(
    Math.sin(turn) * Math.cos(b),
    Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(turn),
  );
  return ((angle * 180) / Math.PI + 360) % 360;
}

const SHAPE_POINTS = 80;
export const SHAPE_SIZE = 100;

// The way as a small drawing in a square, without saying where on earth it is.
function shapeOf(parts: Part[]): RunSummary['shape'] {
  const box = boxOf(parts);
  if (!box) return [];
  const { north, south, east, west } = box;
  const narrow = Math.cos(radians((north + south) / 2));
  const [wide, high] = [(east - west) * narrow, north - south];
  const scale = SHAPE_SIZE / Math.max(wide, high, 1e-6);
  const total = parts.reduce((sum, { points }) => sum + points.length, 0);
  const every = Math.max(Math.ceil(total / SHAPE_POINTS), 1);
  return parts
    .map(({ points }) =>
      points
        .filter((_, i) => i % every === 0 || i === points.length - 1)
        .map(([, lat, lon]): [number, number] => [
          Math.round(((lon - west) * narrow - wide / 2) * scale + SHAPE_SIZE / 2),
          Math.round((high / 2 - (lat - south)) * scale + SHAPE_SIZE / 2),
        ]),
    )
    .filter((line) => line.length > 1);
}

export function summaryOf({ sport, source, weightKg, parts }: Run): Omit<RunSummary, 'id'> {
  return {
    ...{ sport, source, weightKg },
    started: parts[0].started,
    movingMs: movingMsOf(parts, parts.at(-1)!.ended ?? parts.at(-1)!.started),
    meters: Math.round(metersOf(parts)),
    climb: Math.round(climbOf(parts)),
    sprints: sprintsOf(parts).length,
    shape: shapeOf(parts),
  };
}

export const runDay = ({ started }: Pick<RunSummary, 'started'>) => toDay(new Date(started));

const isTime = (value: unknown) => isNumber(value, 1e11, 1e13);

const isPoint = (value: unknown): value is Point =>
  Array.isArray(value) &&
  value.length === 4 &&
  isTime(value[0]) &&
  isNumber(value[1], -90, 90) &&
  isNumber(value[2], -180, 180) &&
  (value[3] === null || isNumber(value[3], -1000, 10000));

// A finished run from a backup or a file.
export function isRun(value: unknown): value is Run {
  if (typeof value !== 'object' || value === null) return false;
  const { sport, source, weightKg, parts } = value as Partial<Run>;
  return (
    SPORTS.includes(sport as Sport) &&
    (source === 'app' || source === 'file') &&
    (weightKg === null || isNumber(weightKg, 0.01, 400)) &&
    Array.isArray(parts) &&
    parts.length > 0 &&
    parts.every(
      (part: Partial<Part> | null, i) =>
        isTime(part?.started) &&
        isTime(part?.ended) &&
        part!.ended! >= part!.started! &&
        (i === 0 || part!.started! >= parts[i - 1].ended!) &&
        Array.isArray(part!.points) &&
        part!.points.every((point, j) => isPoint(point) && (j === 0 || point[0] > part!.points![j - 1][0])),
    )
  );
}

const iso = (t: number) => new Date(t).toISOString();

// GPX 1.1, the file that Strava's website takes.
export function toGpx({ sport, parts }: Run): string {
  const name = sport === 'run' ? 'Run' : 'Walk';
  const segments = parts
    .filter(({ points }) => points.length > 0)
    .map(
      ({ points }) =>
        `<trkseg>\n${points
          .map(
            ([t, lat, lon, alt]) =>
              `<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}">${alt === null ? '' : `<ele>${alt.toFixed(1)}</ele>`}<time>${iso(t)}</time></trkpt>`,
          )
          .join('\n')}\n</trkseg>`,
    );
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Beast Mode" xmlns="http://www.topografix.com/GPX/1/1">
<metadata><time>${iso(parts[0].started)}</time></metadata>
<trk><name>${name}</name><type>${sport === 'run' ? 'running' : 'walking'}</type>
${segments.join('\n')}
</trk>
</gpx>
`;
}

// Longer than this without a new place is a break, not running.
const BREAK_MS = 60000;

// Reads a GPX file, for example one from Strava's "Export GPX".
export function readGpx(text: string): Run {
  if (!/<gpx[\s>]/i.test(text)) throw new Error('This is not a GPX file. On Strava choose "Export GPX".');
  const parts: Part[] = [];
  for (const [, segment] of text.matchAll(/<trkseg[^>]*>(.*?)<\/trkseg>/gis)) {
    let points: Point[] = [];
    const close = () => {
      if (points.length > 1) parts.push({ started: points[0][0], ended: points.at(-1)![0], points });
      points = [];
    };
    for (const [, place, inside] of segment.matchAll(/<trkpt([^>]*)>(.*?)<\/trkpt>/gis)) {
      const read = (from: string, what: RegExp) => from.match(what)?.[1] ?? '';
      const height = read(inside, /<ele>\s*([^<]+)<\/ele>/i);
      const point = [
        Date.parse(read(inside, /<time>\s*([^<]+?)\s*<\/time>/i)),
        Number(read(place, /\blat\s*=\s*["']([^"']+)/i) || NaN),
        Number(read(place, /\blon\s*=\s*["']([^"']+)/i) || NaN),
        height && Number.isFinite(Number(height)) ? Number(height) : null,
      ];
      if (!isPoint(point)) continue;
      const last = points.at(-1) ?? parts.at(-1)?.points.at(-1);
      if (last && point[0] <= last[0]) continue;
      if (points.length && point[0] - points.at(-1)![0] > BREAK_MS) close();
      points.push(point);
    }
    close();
  }
  if (!parts.length) throw new Error('This file has no run with times in it. A planned route has none.');
  const sport = /<type>[^<]*(walk|hik)/i.test(text) ? 'walk' : 'run';
  const run: Run = { sport, source: 'file', weightKg: null, parts };
  if (!isRun(run) || !isDay(runDay(run.parts[0]))) throw new Error('This file is damaged, so nothing was saved.');
  return run;
}
