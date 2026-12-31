/**
 * One-stroke digits, about 210 wide with the baseline at 400. Coordinates are absolute x,y pairs.
 * Digits open on the left start low, because a stroke joining them at the top would close them up.
 */
interface Glyph {
  start: [number, number];
  body: string;
  end: [number, number];
  width: number;
}

const DIGITS: Glyph[] = [
  { start: [100, 400], body: "C-30 400 -30 20 100 20C230 20 230 400 100 400", end: [100, 400], width: 240 },
  { start: [50, 110], body: "L120 20L120 400", end: [120, 400], width: 200 },
  { start: [20, 120], body: "C30 20 210 10 210 130C210 230 60 300 20 400L230 400", end: [230, 400], width: 260 },
  { start: [15, 340], body: "C60 430 215 420 215 300C215 220 140 200 95 200C120 200 200 190 200 110C200 0 60 0 20 80", end: [20, 80], width: 240 },
  { start: [160, 400], body: "L160 180L160 280L215 280L10 280L140 20", end: [140, 20], width: 240 },
  { start: [15, 345], body: "C60 430 215 420 215 270C215 150 95 140 48 190L65 20L195 20", end: [195, 20], width: 240 },
  { start: [110, 400], body: "C240 400 240 190 110 190C30 190 0 250 0 300C0 360 40 400 110 400C20 400 -5 330 0 270C10 150 80 50 180 20", end: [180, 20], width: 240 },
  { start: [85, 400], body: "L210 20L15 20", end: [15, 20], width: 230 },
  { start: [110, 400], body: "C215 400 235 240 110 190C0 150 25 20 110 20C195 20 215 150 110 190C-15 240 5 400 110 400", end: [110, 400], width: 240 },
  { start: [95, 400], body: "C175 330 200 220 195 125C195 250 20 250 20 130C20 0 195 0 195 125", end: [195, 125], width: 230 },
];

const shift = (body: string, dx: number): string =>
  body.replace(/(-?\d+) (-?\d+)/g, (_, x: string, y: string) => `${Number(x) + dx} ${y}`);

/** The year written without lifting the pen, starting at x = 20. */
export function yearPath(year: number): string {
  let d = "";
  let x = 0;
  let pen: [number, number] | null = null;
  for (const ch of String(year)) {
    const g = DIGITS[Number(ch)];
    const [sx, sy] = [g.start[0] + x, g.start[1]];
    if (!pen) d += `M${sx} ${sy}`;
    else if (Math.abs(pen[1] - sy) < 100) d += `L${sx} ${sy}`;
    else d += `C${pen[0] + 100} ${pen[1]} ${sx - 30} ${sy + 130} ${sx} ${sy}`;
    d += shift(g.body, x);
    pen = [g.end[0] + x, g.end[1]];
    x += g.width + 12;
  }
  return d;
}

export const SHOE =
  "M90 400C40 380 50 300 80 250C100 200 90 130 105 70C115 35 160 35 180 70C220 135 300 130 345 55L400 30C440 115 520 185 640 220C790 262 940 265 955 345C962 400 920 425 860 425L130 425C100 425 90 415 90 400C85 350 100 325 150 322C400 345 700 350 955 345";

export const LACES = [
  [405, 125, 470, 62],
  [450, 165, 515, 100],
  [500, 196, 560, 135],
  [555, 220, 610, 162],
] as const;

export const CIRCLE = "M0 -100C55 -100 100 -55 100 0C100 55 55 100 0 100C-55 100 -100 55 -100 0C-100 -55 -55 -100 0 -100";
