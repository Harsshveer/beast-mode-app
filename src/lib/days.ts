// Days are plain "YYYY-MM-DD" strings in the phone's own time zone.

export function toDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

// Noon keeps the date right even where clocks change at midnight.
export function toDate(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date, 12);
}

export function addDays(day: string, amount: number): string {
  const date = toDate(day);
  date.setDate(date.getDate() + amount);
  return toDay(date);
}

export function isDay(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && toDay(toDate(value)) === value;
}

export const isSunday = (day: string) => toDate(day).getDay() === 0;
