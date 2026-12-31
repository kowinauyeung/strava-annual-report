import { blend, easeInOut, mix } from "./geometry";
import { createPen, HEIGHT, WIDTH, type Pen } from "./pen";
import type { Scene } from "./scenes";

const LINE_WIDTH = 16;
const MORPH_SECONDS = 0.7;

export interface Film {
  seconds: number;
  scenes: readonly (Scene & { start: number })[];
  sceneAt(t: number): Scene;
  /** Depends only on `t`, so preview and export draw identical frames. */
  render(ctx: CanvasRenderingContext2D, t: number): void;
}

function mixColor(a: string, b: string, u: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(mix(channel(a, i), channel(b, i), u))).join(",")})`;
}

export function createFilm(list: Scene[], fontFamily: string): Film {
  let start = 0;
  const scenes = list.map((s) => {
    const scene = { ...s, start };
    start += s.seconds;
    return scene;
  });
  const seconds = start;
  const clampTime = (t: number) => Math.min(Math.max(t, 0), seconds - 0.001);
  const indexAt = (t: number) => scenes.findIndex((s) => t < s.start + s.seconds);

  const paint = (pen: Pen, scene: Scene, t: number) => {
    pen.ctx.fillStyle = scene.background;
    pen.ctx.fillRect(0, 0, WIDTH, HEIGHT);
    scene.under?.(pen, scene.line(t));
    scene.draw(pen, t);
  };

  return {
    seconds,
    scenes,
    sceneAt: (t) => scenes[indexAt(clampTime(t))],
    render(ctx, time) {
      const pen = createPen(ctx, fontFamily);
      const t = clampTime(time);
      const i = indexAt(t);
      const scene = scenes[i];
      const local = t - scene.start;
      const before = i > 0 ? scenes[i - 1] : null;
      const u = before ? easeInOut(local / MORPH_SECONDS) : 1;

      let line = scene.line(local);
      let width = scene.lineWidth?.(local) ?? LINE_WIDTH;
      let color = scene.lineColor;
      if (before && u < 1) {
        paint(pen, before, before.seconds);
        line = blend(before.line(before.seconds), line, u);
        width = mix(before.lineWidth?.(before.seconds) ?? LINE_WIDTH, width, u);
        color = mixColor(before.lineColor, color, u);
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, HEIGHT * (1 - u), WIDTH, HEIGHT);
      ctx.clip();
      paint(pen, scene, local);
      ctx.restore();
      pen.line(line, color, width, scene.reveal?.(local) ?? 1);
      if (u === 1) scene.over?.(pen, local);
    },
  };
}
