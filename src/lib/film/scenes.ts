import { daysInYear, type Report } from "../report";
import {
  blend, clamp, easeInOut, easeOut, LINE_POINTS, mix, pathPoints, place, stretch, type Point,
} from "./geometry";
import { HEIGHT, MARGIN, WIDTH, type Pen } from "./pen";
import { CIRCLE, LACES, SHOE, yearPath } from "./shapes";

const C = {
  cobalt: "#1f3fe0", coral: "#ff4d3a", ink: "#12142b", sun: "#ffcf33",
  paper: "#f1f0fb", mint: "#8fe0c4", pink: "#ffb3c7", white: "#ffffff",
} as const;

export type SceneId = "open" | "distance" | "routes" | "climb" | "days" | "highlight" | "shoes" | "summary";

export interface Scene {
  id: SceneId;
  label: string;
  seconds: number;
  background: string;
  foreground: string;
  lineColor: string;
  /** Shape of the one continuous line, `t` seconds into the scene. Always LINE_POINTS long. */
  line(t: number): Point[];
  lineWidth?(t: number): number;
  reveal?(t: number): number;
  under?(pen: Pen, line: Point[]): void;
  draw(pen: Pen, t: number): void;
  over?(pen: Pen, t: number): void;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const BOTTOM = 1500;
const LANDMARKS = [
  { name: "Everest", m: 8849 },
  { name: "Mount Fuji", m: 3776 },
  { name: "Tokyo Tower", m: 333 },
];

const int = (n: number): string => Math.round(n).toLocaleString("en-US");
const plural = (n: number, one: string, many = `${one}s`): string => (Math.round(n) === 1 ? one : many);
const shortDate = (d: Date): string => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
const longDate = (d: Date): string => `${d.getDate()} ${LONG_MONTHS[d.getMonth()]}`;
/** Keeps a decimal while the final value is small. */
const amount = (n: number, final = n): string => (final < 10 ? n.toFixed(1).replace(/\.0$/, "") : int(n));
const km = (n: number): string => (n < 100 ? n.toFixed(1).replace(/\.0$/, "") : int(n));

export function clock(seconds: number): string {
  const s = Math.round(seconds);
  const [h, m, rest] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), String(s % 60).padStart(2, "0")];
  return h ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
}

const at = (line: Point[], x: number, y: number, k: number): Point[] => place(line, x, y, k);

function headline(pen: Pen, value: string, sub: string, t: number, color: string, subColor = color): void {
  pen.text(value, MARGIN, 515, 310, t - 0.4, { color });
  pen.text(sub, MARGIN, 655, 84, t - 0.6, { color: subColor, weight: 700 });
}

function openScene(r: Report): Scene {
  const year = at(pathPoints(yearPath(r.year)), MARGIN - 19, 720, 0.94);
  const sameDay = r.first.toDateString() === r.last.toDateString();
  return {
    id: "open", label: "Opening", seconds: 3.4,
    background: C.cobalt, foreground: C.white, lineColor: C.white,
    line: () => year,
    reveal: (t) => easeInOut((t + 0.3) / 2.3),
    draw(pen, t) {
      // Already in place at 0, because the first frame becomes the cover.
      pen.text("My year in one line", MARGIN, 560, 96, t + 0.6);
      const range = sameDay ? longDate(r.first) : `${longDate(r.first)} to ${longDate(r.last)}`;
      pen.text(range, MARGIN, 1290, 64, t - 1.5, { weight: 700, color: C.sun });
    },
  };
}

function comparison(now: number, before: number): string {
  const ratio = before > 0 ? now / before : 0;
  if (ratio >= 2) return `, ${Math.floor(ratio)}× last year`;
  if (ratio >= 1.01) return `, up ${Math.round((ratio - 1) * 100)}%`;
  return "";
}

function distanceScene(r: Report): Scene {
  const now = r.thisYear[r.thisYear.length - 1];
  const before = r.lastYear[r.lastYear.length - 1];
  const hasBefore = before >= 1;
  const height = BOTTOM - 760;
  const max = Math.max(now, before);
  const curve = (totals: number[]) =>
    stretch(totals.map((v, i): Point => [(i / (totals.length - 1)) * WIDTH, BOTTOM - (v / max) * height]));
  const target = curve(r.thisYear);
  const start = hasBefore ? curve(r.lastYear) : target.map((p): Point => [p[0], BOTTOM]);
  const rise = (t: number) => easeInOut((t - 1.2) / 2.4);
  return {
    id: "distance", label: r.unit === "km" ? "Distance" : "Hours", seconds: 5.8,
    background: C.coral, foreground: C.ink, lineColor: C.white,
    line: (t) => blend(start, target, rise(t)),
    draw(pen, t) {
      const u = rise(t);
      const sub = hasBefore && u < 0.5 ? `in ${r.year - 1}` : `in ${r.year}${comparison(now, before)}`;
      headline(pen, `${amount(mix(hasBefore ? before : 0, now, u), now)} ${r.unit}`, sub, t, C.ink);
      if (hasBefore) {
        pen.faded((t - 2) / 0.6, () => pen.line(start, C.ink, 8));
        const y = BOTTOM - (before / max) * height;
        pen.text(String(r.year - 1), WIDTH - MARGIN, y - 36, 56, t - 3.2, { align: "right", color: C.ink });
      }
      MONTHS.forEach((m, i) =>
        pen.faded((t - 0.8 - i * 0.04) / 0.4, () => {
          pen.ctx.fillStyle = C.ink;
          pen.ctx.font = pen.font(40, 700);
          pen.ctx.textAlign = "center";
          pen.ctx.fillText(m[0], ((i + 0.5) * WIDTH) / 12, 1562);
        }),
      );
    },
  };
}

const SPORT_COLORS: [RegExp, string][] = [
  [/run/i, "#ff7a66"], [/hike/i, C.sun], [/walk/i, C.mint], [/swim/i, "#7fb2ff"], [/ride|cycl|bike/i, C.pink],
];
const sportColor = (type: string): string => SPORT_COLORS.find(([re]) => re.test(type))?.[1] ?? C.white;

function routesScene(r: Report): Scene {
  const hasGps = r.routes.length > 0;
  const circle = hasGps ? [] : pathPoints(CIRCLE);
  const shapes = hasGps
    ? r.routes
    : Array.from({ length: r.count }, () => ({ type: "", points: circle.filter((_, i) => i % 10 === 0) }));
  const [areaTop, areaHeight, areaWidth] = [640, 920, WIDTH - 2 * MARGIN];
  const cols = Math.max(1, Math.ceil(Math.sqrt((shapes.length * areaWidth) / areaHeight)));
  const rows = Math.ceil(shapes.length / cols);
  const size = Math.min(areaWidth / cols, areaHeight / rows);
  const scale = size * 0.0037;
  const cell = (i: number): Point => [
    MARGIN + (areaWidth / cols) * ((i % cols) + 0.5),
    areaTop + (areaHeight / rows) * (Math.floor(i / cols) + 0.5),
  ];
  const heroIndex = r.leadRoute;
  // The highlight's copy of the same route has enough points to be drawn large.
  const hero = hasGps ? stretch(r.highlight?.route ?? shapes[heroIndex].points) : circle;
  const home = cell(heroIndex);
  const thin = clamp(size * 0.055, 2, 12);
  const shrink = (t: number) => easeInOut((t - 1.3) / 0.9);
  return {
    id: "routes", label: hasGps ? "Routes" : "Activities", seconds: 5.2,
    background: C.ink, foreground: C.white, lineColor: C.white,
    line: (t) => {
      const u = shrink(t);
      return at(hero, mix(WIDTH / 2, home[0], u), mix(1080, home[1], u), mix(3.6, scale, u));
    },
    lineWidth: (t) => mix(16, thin * 1.25, shrink(t)),
    draw(pen, t) {
      const hours = `${amount(r.hours)} ${r.hours === 1 ? "hour" : "hours"}`;
      const activities = `${int(r.count)} ${plural(r.count, "activity", "activities")}`;
      pen.text(hasGps ? `${int(r.routes.length)} ${plural(r.routes.length, "route")}` : activities, MARGIN, 460, 220, t - 0.4);
      pen.text(hasGps ? `${activities}, ${hours}` : hours, MARGIN, 565, 84, t - 0.6, { weight: 700, color: C.sun });
      shapes.forEach((shape, i) => {
        if (i === heroIndex) return;
        const [x, y] = cell(i);
        const u = (t - 1.7 - (Math.hypot(x - home[0], y - home[1]) / 900) * 1.1) / 0.7;
        if (u > 0) pen.line(at(shape.points, x, y, scale), sportColor(shape.type), thin, easeInOut(u));
      });
    },
  };
}

function climbScene(r: Report): Scene {
  const base = 1540;
  const peak = (e: number[]) => Math.max(...e) - Math.min(...e);
  const tallest = Math.max(...r.climbs.map((c) => peak(c.elevations)), 1);
  const slot = WIDTH / r.climbs.length;
  const height = (m: number) => base - 20 - (m / tallest) * 560;
  const ridge = stretch([
    [0, base],
    ...r.climbs.flatMap((c, i) => {
      const low = Math.min(...c.elevations);
      return c.elevations.map((e, j): Point => [(i + (j + 0.5) / c.elevations.length) * slot, height(e - low)]);
    }),
    [WIDTH, base],
  ]);
  const mark = LANDMARKS.find((l) => r.climbM >= l.m);
  const labelled = r.climbs.map((_, i) => i).sort((a, b) => r.climbs[b].gainM - r.climbs[a].gainM).slice(0, 3);
  return {
    id: "climb", label: "Climbing", seconds: 5.4,
    background: C.sun, foreground: C.ink, lineColor: C.ink,
    line: (t) =>
      ridge.map((p, i): Point => [p[0], mix(base, p[1], easeOut((t - 0.7 - (i / LINE_POINTS) * 1.4) / 0.9))]),
    under({ ctx }, line) {
      ctx.beginPath();
      ctx.moveTo(0, HEIGHT);
      for (const p of line) ctx.lineTo(...p);
      ctx.lineTo(WIDTH, HEIGHT);
      ctx.fillStyle = C.cobalt;
      ctx.fill();
    },
    draw(pen, t) {
      const sub = mark ? `climbed, ${(r.climbM / mark.m).toFixed(1)}× ${mark.name}` : "climbed";
      headline(pen, `${int(r.climbM * easeOut((t - 0.5) / 1.8))} m`, sub, t, C.ink);
      labelled.forEach((i, k) => {
        const c = r.climbs[i];
        const mid = (i + 0.5) * slot;
        const align = mid > WIDTH - 200 ? "right" : mid < 200 ? "left" : "center";
        const x = align === "right" ? WIDTH - 40 : align === "left" ? 40 : mid;
        const y = height(peak(c.elevations));
        const label = c.descentM > c.gainM * 2 ? `${int(c.descentM)} m down` : `${int(c.gainM)} m`;
        pen.text(label, x, y - 40, 62, t - 2.6 - k * 0.2, { align, color: C.ink });
        pen.text(c.name, x, y - 108, 38, t - 2.7 - k * 0.2, { align, color: C.ink, maxWidth: 300, weight: 700 });
      });
    },
  };
}

function daysScene(r: Report): Scene {
  const lengths = MONTHS.map((_, m) => new Date(r.year, m + 1, 0).getDate());
  const monthOf = (day: number): [number, number] => {
    let m = 0;
    while (day >= lengths[m]) day -= lengths[m++];
    return [m, day];
  };
  const spot = (day: number): Point => {
    const [m, d] = monthOf(day);
    return [MARGIN + 76 + d * 28.8, 700 + m * 74];
  };
  const range = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);

  const isStreak = r.streak.length >= 3;
  const perMonth = lengths.map((_, m) => [...r.days.keys()].filter((d) => monthOf(d)[0] === m).length);
  const busiest = perMonth.indexOf(Math.max(...perMonth));
  const monthStart = lengths.slice(0, busiest).reduce((a, b) => a + b, 0);
  const marked = isStreak ? range(r.streak.start, r.streak.length) : range(monthStart, lengths[busiest]);
  const line = stretch(marked.map(spot));

  const date = (day: number) => {
    const [m, d] = monthOf(day);
    return `${d + 1} ${MONTHS[m]}`;
  };
  const sub = isStreak
    ? `${r.streak.length} in a row, ${date(r.streak.start)} to ${date(r.streak.start + r.streak.length - 1)}`
    : `Busiest in ${LONG_MONTHS[busiest]}`;
  const year = range(0, daysInYear(r.year));
  return {
    id: "days", label: "Active days", seconds: 4.8,
    background: C.paper, foreground: C.ink, lineColor: C.coral,
    line: () => line,
    lineWidth: () => 30,
    draw(pen, t) {
      pen.text(`${r.days.size} active ${plural(r.days.size, "day")}`, MARGIN, 460, 220, t - 0.4, { color: C.ink });
      pen.text(sub, MARGIN, 565, 84, t - 0.6, { weight: 700, color: "#d4301f" });
      MONTHS.forEach((m, i) =>
        pen.faded((t - 0.4) / 0.5, () => {
          pen.ctx.fillStyle = C.ink;
          pen.ctx.font = pen.font(44, 700);
          pen.ctx.textAlign = "left";
          pen.ctx.fillText(m[0], MARGIN, 715 + i * 74);
        }),
      );
      for (const day of year) {
        const minutes = r.days.get(day);
        const grow = easeOut((t - 0.5 - (day / 365) * 1.6) / 0.35);
        const radius = minutes === undefined ? 3.5 : clamp(6 + Math.sqrt(minutes) * 0.62, 8, 15);
        pen.dot(...spot(day), radius * grow, minutes === undefined ? "#b9bcdb" : C.cobalt);
      }
    },
    over(pen, t) {
      pen.faded((t - 1) / 0.5, () => {
        for (const day of marked) if (r.days.has(day)) pen.dot(...spot(day), 6, C.white);
      });
    },
  };
}

function highlightScene(r: Report, h: NonNullable<Report["highlight"]>): Scene {
  const route = h.route
    ? at(stretch(h.route), WIDTH / 2, 1385, 1.8)
    : stretch([[MARGIN, 1385], [WIDTH - MARGIN, 1385]]);
  const other = h.other ? `Also raced ${int(h.other.km)} km in ${clock(h.other.seconds)}` : null;
  return {
    id: "highlight", label: h.isRace ? "Race day" : "Longest activity", seconds: 5.2,
    background: C.mint, foreground: C.ink, lineColor: C.coral,
    line: () => route,
    draw(pen, t) {
      const { ctx } = pen;
      pen.text(h.isRace ? "Race day" : "The longest one", MARGIN, 430, 200, t - 0.3, { color: C.ink });
      if (other) pen.text(other, MARGIN, 515, 64, t - 1.5, { weight: 700, color: C.ink });
      const u = easeOut((t - 0.3) / 0.7);
      const [w, hgt] = [920, 600];
      ctx.save();
      ctx.translate(WIDTH / 2, 860 + (1 - u) * 1300);
      ctx.rotate(mix(0.12, -0.025, u));
      ctx.fillStyle = "#12142b2b";
      ctx.fillRect(-w / 2 + 16, -hgt / 2 + 18, w, hgt);
      ctx.fillStyle = C.white;
      ctx.fillRect(-w / 2, -hgt / 2, w, hgt);
      ctx.fillStyle = C.cobalt;
      ctx.fillRect(-w / 2, -hgt / 2, w, 190);
      for (const x of [-1, 1]) for (const y of [-1, 1]) pen.dot(x * (w / 2 - 34), y * (hgt / 2 - 34), 13, C.mint);
      const lines = pen.wrap(h.name, 54, w - 150, 2);
      ctx.fillStyle = C.white;
      ctx.textAlign = "center";
      lines.forEach((s, i) => ctx.fillText(s, 0, -hgt / 2 + (lines.length > 1 ? 82 : 116) + i * 68));
      ctx.fillStyle = C.ink;
      ctx.font = pen.font(300);
      ctx.fillText(clock(h.seconds), 0, 160, w - 80);
      ctx.font = pen.font(66, 700);
      ctx.fillText(`${km(h.km)} km, ${shortDate(h.date)}`, 0, 250);
      ctx.restore();
    },
  };
}

function shoesScene(r: Report): Scene {
  const [x, y, k] = [MARGIN - 20, 860, 0.98];
  const shoe = at(pathPoints(SHOE), x, y, k);
  const value = r.shoe?.km ?? r.steps;
  return {
    id: "shoes", label: r.shoe ? "Shoes" : "Steps", seconds: 4.2,
    background: C.pink, foreground: C.ink, lineColor: C.ink,
    line: () => shoe,
    draw(pen, t) {
      const { ctx } = pen;
      const shown = int(value * easeOut((t - 0.4) / 1.6));
      headline(pen, r.shoe ? `${shown} km` : shown, r.shoe ? "in one pair of shoes" : "steps", t, C.ink);
      pen.faded((t - 0.8) / 0.6, () => {
        ctx.beginPath();
        for (const p of shoe) ctx.lineTo(...p);
        ctx.fillStyle = C.white;
        ctx.fill();
      });
      LACES.forEach(([x1, y1, x2, y2], i) =>
        pen.line([[x + x1 * k, y + y1 * k], [x + x2 * k, y + y2 * k]], C.coral, 16, easeOut((t - 1.1 - i * 0.12) / 0.35)),
      );
      if (r.shoe) pen.text(r.shoe.name, MARGIN, 1440, 96, t - 1.3, { color: C.ink });
    },
  };
}

function summaryScene(r: Report): Scene {
  const year = at(pathPoints(yearPath(r.year)), MARGIN - 12, 290, 0.62);
  const rows: [number, string][] = [
    [r.km, "km"],
    [r.count, plural(r.count, "activity", "activities")],
    [r.hours, r.hours === 1 ? "hour" : "hours"],
    [r.climbM, "m climbed"],
    [r.days.size, `active ${plural(r.days.size, "day")}`],
  ];
  const shown = rows.filter(([n]) => n >= 0.1);
  return {
    id: "summary", label: "Summary", seconds: 5,
    background: C.cobalt, foreground: C.white, lineColor: C.sun,
    line: () => year,
    draw(pen, t) {
      shown.forEach(([n, unit], i) => {
        const y = 810 + i * 185;
        pen.faded(easeOut((t - 0.4 - i * 0.13) / 0.4) * 0.4, () => {
          pen.ctx.fillStyle = C.white;
          pen.ctx.fillRect(MARGIN, y + 30, WIDTH - 2 * MARGIN, 4);
        });
        pen.text(amount(n), MARGIN, y, 160, t - 0.4 - i * 0.13);
        pen.text(unit, WIDTH - MARGIN, y, 84, t - 0.5 - i * 0.13, { align: "right", weight: 700, color: C.sun });
      });
    },
  };
}

/** Scenes the report has data for, in playing order. */
export function buildScenes(r: Report): Scene[] {
  const scenes: (Scene | false)[] = [
    openScene(r),
    r.thisYear[r.thisYear.length - 1] >= 1 && distanceScene(r),
    routesScene(r),
    r.climbs.length > 0 && r.climbM >= 100 && climbScene(r),
    daysScene(r),
    r.highlight !== null && highlightScene(r, r.highlight),
    (r.shoe !== null || r.steps >= 1000) && shoesScene(r),
    summaryScene(r),
  ];
  return scenes.filter((s): s is Scene => s !== false);
}
