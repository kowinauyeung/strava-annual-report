import type { Point } from "./film/geometry";
import { dayOfYear, daysInYear, longestStreak, type Report } from "./report";

/** Deterministic, so the sample film is the same on every visit. */
function random(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function loop(rand: () => number, points: number): Point[] {
  const waves = [1, 2, 3].map((n) => ({ n, size: (rand() * 0.7) / n, turn: rand() * 6.28 }));
  const flat = 0.35 + rand() * 0.65;
  return Array.from({ length: points }, (_, i): Point => {
    const a = (i / (points - 1)) * Math.PI * 2;
    const radius = 62 * waves.reduce((r, w) => r + w.size * Math.sin(a * w.n + w.turn), 1);
    return [Math.cos(a) * radius, Math.sin(a) * radius * flat];
  });
}

function mountain(rand: () => number, gain: number): number[] {
  const top = 0.35 + rand() * 0.3;
  return Array.from({ length: 60 }, (_, i) => {
    const u = i / 59;
    const slope = u < top ? u / top : (1 - u) / (1 - top);
    return 200 + gain * (slope ** 1.3 + Math.sin(u * 40) * 0.025);
  });
}

export function sampleReport(year: number): Report {
  const rand = random(7);
  const total = daysInYear(year);
  const days = new Map<number, number>();
  const thisYear: number[] = [];
  const lastYear: number[] = [];
  let [now, before] = [0, 0];
  for (let d = 0; d < total; d++) {
    if (rand() < 0.42 || (d > 200 && d < 215)) {
      days.set(d, 25 + rand() * 90);
      now += 4 + rand() * 9;
    }
    if (rand() < 0.2) before += 3 + rand() * 8;
    thisYear.push(now);
    lastYear.push(before);
  }
  const leadRoute = Math.floor(days.size * 0.6);
  const climbs = [420, 860, 610, 1240, 540].map((gainM, i) => ({
    name: ["Coast path", "North ridge", "Forest loop", "Summit day", "Old pass"][i],
    gainM,
    descentM: gainM,
    elevations: mountain(rand, gainM),
  }));
  const raceDate = new Date(year, 9, 18);
  return {
    year,
    first: new Date(year, 0, 3),
    last: new Date(year, 11, 28),
    count: days.size,
    km: now,
    hours: [...days.values()].reduce((a, b) => a + b, 0) / 60,
    climbM: 7450,
    steps: 0,
    thisYear,
    lastYear,
    unit: "km",
    routes: [...days.keys()].map((d) => ({ type: d % 9 === 0 ? "Hike" : d % 7 === 0 ? "Ride" : "Run", points: loop(rand, 40) })),
    leadRoute,
    climbs,
    days: days.set(dayOfYear(raceDate), 118),
    streak: longestStreak(days.keys()),
    highlight: {
      isRace: true, name: "Riverside Half Marathon", date: raceDate, km: 21.1, seconds: 6732, route: loop(rand, 160), other: null,
    },
    shoe: { name: "Everyday trainer", km: 612 },
  };
}
