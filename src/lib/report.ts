import type { Activity } from "./archive/activities";
import type { ArchiveSource } from "./archive/source";
import { parseTrack, type TrackPoint } from "./archive/track";
import { resample, type Point } from "./film/geometry";

export interface Route {
  type: string;
  /** Shape only: centred on 0,0 and scaled so the longer side spans 200. No coordinates survive. */
  points: Point[];
}

export interface Climb {
  name: string;
  gainM: number;
  descentM: number;
  elevations: number[];
}

export interface Highlight {
  isRace: boolean;
  name: string;
  date: Date;
  km: number;
  seconds: number;
  route: Point[] | null;
  other: { km: number; seconds: number } | null;
}

export interface Report {
  year: number;
  first: Date;
  last: Date;
  count: number;
  km: number;
  hours: number;
  climbM: number;
  steps: number;
  /** Running total for each day of the year, in `unit`. */
  thisYear: number[];
  lastYear: number[];
  unit: "km" | "hours";
  routes: Route[];
  /** The route that opens the routes scene. */
  leadRoute: number;
  climbs: Climb[];
  /** Day of year (from 0) to active minutes. */
  days: Map<number, number>;
  streak: { start: number; length: number };
  highlight: Highlight | null;
  shoe: { name: string; km: number } | null;
}

const DAY = 86_400_000;
const ON_FOOT = /run|walk|hike/i;
const ROUTE_POINTS = 48;
const HERO_POINTS = 160;
const PROFILE_POINTS = 60;
const MAX_CLIMBS = 7;

export const daysInYear = (year: number): number => (new Date(year, 1, 29).getMonth() === 1 ? 366 : 365);

export const dayOfYear = (d: Date): number =>
  Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 1)) / DAY);

export const yearsIn = (activities: Activity[]): number[] =>
  [...new Set(activities.map((a) => a.date.getFullYear()))].sort((a, b) => b - a);

const sum = (list: Activity[], pick: (a: Activity) => number): number => list.reduce((t, a) => t + pick(a), 0);

function runningTotal(list: Activity[], year: number, pick: (a: Activity) => number): number[] {
  const perDay = new Array<number>(daysInYear(year)).fill(0);
  for (const a of list) perDay[dayOfYear(a.date)] += pick(a);
  let total = 0;
  return perDay.map((v) => (total += v));
}

export function longestStreak(days: Iterable<number>): { start: number; length: number } {
  let best = { start: 0, length: 0 };
  let start = -1;
  let prev = -2;
  for (const d of [...days].sort((a, b) => a - b)) {
    if (d !== prev + 1) start = d;
    prev = d;
    if (d - start + 1 > best.length) best = { start, length: d - start + 1 };
  }
  return best;
}

export function toShape(track: TrackPoint[], count: number): Point[] | null {
  if (track.length < 2) return null;
  const k = Math.cos((track[0].lat * Math.PI) / 180);
  const line = resample(
    track.map((p): Point => [p.lon * k, -p.lat]),
    count,
  );
  const xs = line.map((p) => p[0]);
  const ys = line.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const size = Math.max(x1 - x0, y1 - y0);
  // About 50 m: anything smaller is GPS jitter from standing still.
  if (size < 0.0005) return null;
  return line.map(([x, y]): Point => [((x - (x0 + x1) / 2) / size) * 200, ((y - (y0 + y1) / 2) / size) * 200]);
}

function toProfile(track: TrackPoint[]): number[] | null {
  const ele = track.flatMap((p) => (p.ele === null ? [] : [p.ele]));
  if (ele.length < PROFILE_POINTS) return null;
  return Array.from({ length: PROFILE_POINTS }, (_, i) =>
    ele[Math.round((i * (ele.length - 1)) / (PROFILE_POINTS - 1))],
  );
}

/** A recording can't span more height than it climbed or descended, unless its altitude jumped. */
function isPlausible(elevations: number[], a: Activity): boolean {
  const span = Math.max(...elevations) - Math.min(...elevations);
  return span <= Math.max(a.climbM, a.descentM) * 1.3 + 50;
}

function favouriteShoe(list: Activity[]): Report["shoe"] {
  const km = new Map<string, number>();
  for (const a of list) if (a.gear && ON_FOOT.test(a.type)) km.set(a.gear, (km.get(a.gear) ?? 0) + a.distanceKm);
  const [top] = [...km].sort((a, b) => b[1] - a[1]);
  return top && top[1] >= 1 ? { name: top[0], km: top[1] } : null;
}

export async function buildReport(
  activities: Activity[],
  year: number,
  source: ArchiveSource,
  onProgress: (done: number, total: number) => void = () => {},
): Promise<Report> {
  const list = activities.filter((a) => a.date.getFullYear() === year);
  const previous = activities.filter((a) => a.date.getFullYear() === year - 1);
  if (!list.length) throw new Error(`No activities in ${year}`);

  const tracks = new Map<Activity, { shape: Point[] | null; hero: Point[] | null; profile: number[] | null }>();
  for (const [i, a] of list.entries()) {
    if (a.file) {
      try {
        const bytes = await source.read(a.file);
        const track = bytes ? await parseTrack(a.file, bytes) : [];
        tracks.set(a, { shape: toShape(track, ROUTE_POINTS), hero: toShape(track, HERO_POINTS), profile: toProfile(track) });
      } catch {
        // One unreadable recording only costs its own route; its CSV totals still count.
      }
    }
    onProgress(i + 1, list.length);
  }

  const km = sum(list, (a) => a.distanceKm);
  const unit = km >= 1 ? "km" : "hours";
  const pick = unit === "km" ? (a: Activity) => a.distanceKm : (a: Activity) => a.movingSec / 3600;

  const days = new Map<number, number>();
  for (const a of list) days.set(dayOfYear(a.date), (days.get(dayOfYear(a.date)) ?? 0) + a.movingSec / 60);

  const byDistance = list.filter((a) => a.distanceKm > 0).sort((a, b) => b.distanceKm - a.distanceKm);
  const races = byDistance.filter((a) => a.tags.includes("race"));
  const top = races[0] ?? byDistance[0];
  const withRoute = list.filter((a) => tracks.get(a)?.shape);
  const time = (a: Activity) => (races.length ? a.elapsedSec : a.movingSec);

  return {
    year,
    first: list[0].date,
    last: list[list.length - 1].date,
    count: list.length,
    km,
    hours: sum(list, (a) => a.movingSec) / 3600,
    climbM: sum(list, (a) => a.climbM),
    steps: sum(list, (a) => a.steps),
    unit,
    thisYear: runningTotal(list, year, pick),
    lastYear: runningTotal(previous, year - 1, pick),
    leadRoute: Math.max(0, withRoute.indexOf(top)),
    routes: withRoute.flatMap((a) => {
      const points = tracks.get(a)?.shape;
      return points ? [{ type: a.type, points }] : [];
    }),
    climbs: list
      .flatMap((a) => {
        const elevations = tracks.get(a)?.profile;
        return elevations && a.climbM >= 20 && isPlausible(elevations, a) ? [{ date: a.date, name: a.name, gainM: a.climbM, descentM: a.descentM, elevations }] : [];
      })
      .sort((a, b) => b.gainM - a.gainM)
      .slice(0, MAX_CLIMBS)
      .sort((a, b) => a.date.getTime() - b.date.getTime()),
    days,
    streak: longestStreak(days.keys()),
    highlight: top
      ? {
          isRace: races.length > 0,
          name: top.name,
          date: top.date,
          km: top.distanceKm,
          seconds: time(top),
          route: tracks.get(top)?.hero ?? null,
          other: races[1] ? { km: races[1].distanceKm, seconds: races[1].elapsedSec } : null,
        }
      : null,
    shoe: favouriteShoe(list),
  };
}
