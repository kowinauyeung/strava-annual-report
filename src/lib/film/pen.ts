import { clamp, easeOut, mix, type Point } from "./geometry";

export const WIDTH = 1080;
export const HEIGHT = 1920;
export const MARGIN = 70;

export interface TextOptions {
  color?: string;
  align?: CanvasTextAlign;
  weight?: 700 | 900;
  maxWidth?: number;
}

export type Pen = ReturnType<typeof createPen>;

export function createPen(ctx: CanvasRenderingContext2D, fontFamily: string) {
  const font = (size: number, weight = 900) => `${weight} ${size}px ${fontFamily}`;

  /** Text that rises out of its own baseline. `t` is seconds since it should start. */
  function text(value: string, x: number, y: number, size: number, t: number, o: TextOptions = {}): void {
    if (t <= 0) return;
    const maxWidth = o.maxWidth ?? WIDTH - 2 * MARGIN;
    ctx.font = font(size, o.weight);
    const width = ctx.measureText(value).width;
    const px = width > maxWidth ? (size * maxWidth) / width : size;
    ctx.save();
    ctx.font = font(px, o.weight);
    ctx.beginPath();
    ctx.rect(0, y - px * 1.05, WIDTH, px * 1.32);
    ctx.clip();
    ctx.fillStyle = o.color ?? "#fff";
    ctx.textAlign = o.align ?? "left";
    ctx.fillText(value, x, y + (1 - easeOut(t / 0.55)) * px * 1.3);
    ctx.restore();
  }

  /** Draws the first `upTo` (0 to 1) of a line. */
  function line(points: readonly Point[], color: string, width: number, upTo = 1): void {
    const n = clamp(upTo) * (points.length - 1);
    if (n <= 0) return;
    const whole = Math.floor(n);
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let i = 1; i <= whole; i++) ctx.lineTo(...points[i]);
    if (whole < points.length - 1) {
      const [a, b] = [points[whole], points[whole + 1]];
      ctx.lineTo(mix(a[0], b[0], n - whole), mix(a[1], b[1], n - whole));
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.stroke();
  }

  function dot(x: number, y: number, radius: number, color: string): void {
    if (radius <= 0) return;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function faded(alpha: number, draw: () => void): void {
    ctx.save();
    ctx.globalAlpha *= clamp(alpha);
    draw();
    ctx.restore();
  }

  /** Breaks at word boundaries, including in Japanese and Chinese where there are no spaces. */
  function wrap(value: string, size: number, maxWidth: number, maxLines: number): string[] {
    ctx.font = font(size);
    const lines = [""];
    for (const { segment } of new Intl.Segmenter(undefined, { granularity: "word" }).segment(value)) {
      const current = lines[lines.length - 1];
      if (current && ctx.measureText(current + segment).width > maxWidth) lines.push(segment.trimStart());
      else lines[lines.length - 1] = current + segment;
    }
    if (lines.length <= maxLines) return lines;
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].trimEnd()}…`;
    return kept;
  }

  return { ctx, font, text, line, dot, faded, wrap };
}
