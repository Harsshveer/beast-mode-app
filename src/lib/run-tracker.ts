import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import {
  addPoint,
  deleteRun,
  finishRun,
  lastPoint,
  lastWeight,
  loadActive,
  loadData,
  loadRun,
  pauseRun,
  resumeRun,
  startRun,
} from './db';
import { openDb } from './open-db';
import { isUseful, type Point, type Run, type Sport } from './run';

const TASK = 'beast-mode-run';

export type LiveRun = Run & { id: number; paused: boolean };

let live: LiveRun | null | undefined;
const listeners = new Set<() => void>();

function readLive(): LiveRun | null {
  const db = openDb();
  const active = loadActive(db);
  return active && { ...loadRun(db, active.id)!, id: active.id, paused: active.paused };
}

function refresh() {
  live = readLive();
  for (const listener of listeners) listener();
}

// Every place goes straight into the database, so a run survives even if iOS closes the app.
function receive(locations: Location.LocationObject[]) {
  const db = openDb();
  const active = loadActive(db);
  if (!active || active.paused) return;
  let last = lastPoint(db, active);
  let added = false;
  for (const { timestamp, coords } of locations) {
    const { latitude, longitude, altitude, accuracy } = coords;
    const point: Point = [Math.round(timestamp), latitude, longitude, altitude];
    // The first answer can be an old place from before the start.
    if (point[0] < active.started || !isUseful(last, point, accuracy)) continue;
    addPoint(db, active, point);
    last = point;
    added = true;
  }
  if (added && AppState.currentState === 'active') refresh();
}

// Must be defined as soon as the app starts, also when iOS wakes it in the background. See index.ts.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data }) => {
  if (data?.locations) receive(data.locations);
});

const listen = () =>
  Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    activityType: Location.ActivityType.Fitness,
    distanceInterval: 3,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
  });

async function stopListening() {
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
}

export async function startTracking(sport: Sport) {
  const db = openDb();
  startRun(db, sport, lastWeight(loadData(db).health), Date.now());
  try {
    await listen();
  } catch (error) {
    deleteRun(db, loadActive(db)!.id);
    throw error;
  } finally {
    refresh();
  }
}

export async function pauseTracking() {
  pauseRun(openDb(), Date.now());
  refresh();
  await stopListening();
}

export async function resumeTracking() {
  await listen();
  resumeRun(openDb(), Date.now());
  refresh();
}

export async function finishTracking(): Promise<number> {
  const id = finishRun(openDb(), Date.now());
  refresh();
  await stopListening();
  return id;
}

export async function discardTracking() {
  const active = loadActive(openDb());
  if (active) deleteRun(openDb(), active.id);
  refresh();
  await stopListening();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const opened = AppState.addEventListener('change', (state) => state === 'active' && refresh());
  return () => {
    listeners.delete(listener);
    opened.remove();
  };
}

export const useLiveRun = () =>
  useSyncExternalStore(subscribe, () => (live === undefined ? (live = readLive()) : live));

// After the app was closed during a run, listening starts again as soon as the app is open.
export function useKeepTracking() {
  useEffect(() => {
    const active = loadActive(openDb());
    if (!active || active.paused) return;
    Location.hasStartedLocationUpdatesAsync(TASK)
      .then((on) => (on ? undefined : listen()))
      .catch(() => pauseTracking());
  }, []);
}

// For the map before the start. Only call it once access is on.
export async function whereAmI() {
  const { coords } = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync());
  return { latitude: coords.latitude, longitude: coords.longitude };
}

// The time now, once a second while `on`.
export function useNow(on: boolean): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!on) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [on]);
  return now;
}

// "ask": not asked yet. "blocked": switched off in Settings. "rough": Precise Location is off, too vague for a run.
export type PlaceAccess = 'checking' | 'ask' | 'blocked' | 'rough' | 'on';

const accessOf = ({ granted, status, ios }: Location.LocationPermissionResponse): PlaceAccess => {
  if (!granted) return status === 'undetermined' ? 'ask' : 'blocked';
  return ios?.accuracy === 'reduced' ? 'rough' : 'on';
};

export function usePlaceAccess() {
  const [access, setAccess] = useState<PlaceAccess>('checking');
  useEffect(() => {
    const check = () => Location.getForegroundPermissionsAsync().then((answer) => setAccess(accessOf(answer)));
    check();
    const opened = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => opened.remove();
  }, []);
  const ask = useCallback(async () => {
    const answer = accessOf(await Location.requestForegroundPermissionsAsync());
    setAccess(answer);
    return answer;
  }, []);
  return { access, ask };
}
