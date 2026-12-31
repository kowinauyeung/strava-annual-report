export type Point = [number, number];

/** Every shape the line takes has this many points, so any two can be blended point by point. */
export const LINE_POINTS = 320;

export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
export const mix = (a: number, b: number, u: number): number => a + (b - a) * u;
export const easeOut = (u: number): number => 1 - (1 - clamp(u)) ** 4;
export const easeInOut = (u: number): number => {
  const v = clamp(u);
  return v < 0.5 ? 4 * v ** 3 : 1 - (2 - 2 * v) ** 3 / 2;
};

export const blend = (a: Point[], b: Point[], u: number): Point[] =>
  a.map((p, i): Point => [mix(p[0], b[i][0], u), mix(p[1], b[i][1], u)]);

export const place = (line: Point[], x: number, y: number, k: number): Point[] =>
  line.map((p): Point => [x + p[0] * k, y + p[1] * k]);

/** Evenly spaced points along the line's length. */
export function resample(line: Point[], count: number): Point[] {
  const at = [0];
  for (let i = 1; i < line.length; i++) {
    at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  }
  const total = at[at.length - 1];
  let j = 0;
  return Array.from({ length: count }, (_, i): Point => {
    const want = (total * i) / (count - 1);
    while (j < line.length - 2 && at[j + 1] < want) j++;
    const span = at[j + 1] - at[j];
    const u = span ? (want - at[j]) / span : 0;
    return [mix(line[j][0], line[j + 1][0], u), mix(line[j][1], line[j + 1][1], u)];
  });
}

/** Points taken at even steps through the list, which keeps time on the x axis linear. */
export function stretch(line: Point[], count = LINE_POINTS): Point[] {
  if (line.length === 1) return Array.from({ length: count }, (): Point => [...line[0]]);
  return Array.from({ length: count }, (_, i): Point => {
    const p = (i / (count - 1)) * (line.length - 1);
    const j = Math.min(line.length - 2, Math.floor(p));
    return [mix(line[j][0], line[j + 1][0], p - j), mix(line[j][1], line[j + 1][1], p - j)];
  });
}

export function pathPoints(d: string): Point[] {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  const length = path.getTotalLength();
  return Array.from({ length: LINE_POINTS }, (_, i): Point => {
    const p = path.getPointAtLength((length * i) / (LINE_POINTS - 1));
    return [p.x, p.y];
  });
}
