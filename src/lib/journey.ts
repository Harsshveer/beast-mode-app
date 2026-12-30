// A place the user knows, with its distance from home. Typed in the app and kept on the phone only.
export type Place = { name: string; km: number };

export const isPlace = (value: unknown): value is Place => {
  if (typeof value !== 'object' || value === null) return false;
  const { name, km } = value as Partial<Place>;
  return typeof name === 'string' && name.trim() !== '' && name.length <= 40 && Number.isFinite(km) && isKm(km!);
};
const isKm = (km: number) => km >= 0.1 && km <= 5000;

// Used until the user adds a place.
const KNOWN = [
  { name: 'the length of Marine Drive in Mumbai', km: 3.6 },
  { name: 'the height of Mount Everest', km: 8.85 },
  { name: 'a full marathon', km: 42.195 },
];

export type Journey = { part: number; text: string };

// Turns kilometres into something easy to picture. `part` is how far along the way, from 0 to 1.
export function journeyOf(km: number, place: Place | null): Journey {
  const goal = place ?? KNOWN.findLast((known) => known.km <= km) ?? KNOWN[0];
  const times = km / goal.km;
  const part = Math.min(times, 1);
  if (times < 1) {
    const percent = `${Math.floor(times * 100)}%`;
    return { part, text: place ? `${percent} of the way to ${goal.name}` : `${percent} of ${goal.name}` };
  }
  const often = times < 1.1 ? '' : ` ${(Math.floor(times * 10) / 10).toFixed(1)} times`;
  if (place) return { part, text: `Like walking from home to ${goal.name}${often}` };
  return { part, text: `As far as ${goal.name}${often && `,${often}`}` };
}
