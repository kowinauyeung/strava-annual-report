"use client";

import { useEffect, useRef, useState } from "react";
import type { Film } from "@/lib/film/film";
import { HEIGHT, WIDTH } from "@/lib/film/pen";
import type { Scene } from "@/lib/film/scenes";

interface Props {
  film: Film | null;
  label: string;
  controls?: boolean;
  onScene?: (scene: Scene) => void;
}

export function Player({ film, label, controls = false, onScene }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const time = useRef(0);
  const [playing, setPlaying] = useState(true);
  const [position, setPosition] = useState(0);

  useEffect(() => {
    if (!film || !matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // A still frame with the whole opening title drawn.
    time.current = 2.8;
    setPlaying(false);
  }, [film]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!film || !ctx) return;
    let scene: Scene | null = null;
    let handle = 0;
    let last: number | null = null;
    time.current = Math.min(time.current, film.seconds - 0.01);

    const draw = () => {
      film.render(ctx, time.current);
      if (controls) setPosition(time.current);
      const next = film.sceneAt(time.current);
      if (next !== scene) onScene?.((scene = next));
    };
    const tick = (now: number) => {
      // Capped so returning from a background tab resumes instead of jumping ahead.
      if (last !== null) time.current = (time.current + Math.min(0.1, (now - last) / 1000)) % film.seconds;
      last = now;
      draw();
      handle = requestAnimationFrame(tick);
    };
    draw();
    if (playing) handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [film, playing, controls, onScene]);

  const seek = (t: number) => {
    time.current = t;
    setPlaying(false);
    setPosition(t);
    const ctx = canvas.current?.getContext("2d");
    if (!film || !ctx) return;
    film.render(ctx, t);
    onScene?.(film.sceneAt(t));
  };

  return (
    <div>
      <canvas
        ref={canvas}
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-label={label}
        className="block aspect-[9/16] w-full rounded-3xl bg-cobalt ring-3 ring-ink"
      />
      {controls && film && (
        <div className="mt-4 flex items-center gap-4">
          <button className="btn min-w-24 border-2 border-current" onClick={() => setPlaying(!playing)}>
            {playing ? "Pause" : "Play"}
          </button>
          <input
            type="range"
            aria-label="Position in video"
            className="h-11 min-w-0 flex-1 accent-current"
            min={0}
            max={film.seconds - 0.01}
            step={0.01}
            value={position}
            onChange={(e) => seek(Number(e.target.value))}
          />
        </div>
      )}
    </div>
  );
}
