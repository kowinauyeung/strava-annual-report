import type { Film } from "./film";
import { HEIGHT, WIDTH } from "./pen";

const FPS = 30;
const BITRATE = 8_000_000;

export class ExportUnsupportedError extends Error {}

function newCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new ExportUnsupportedError("Canvas is not available");
  return [canvas, ctx];
}

export async function exportMp4(film: Film, onProgress: (done: number) => void, signal: AbortSignal): Promise<Blob> {
  const { BufferTarget, CanvasSource, canEncodeVideo, Mp4OutputFormat, Output, Quality } = await import("mediabunny");
  const quality = new Quality({ bitrate: BITRATE });
  if (!(await canEncodeVideo("avc", { width: WIDTH, height: HEIGHT, frameRate: FPS, quality }))) {
    throw new ExportUnsupportedError("H.264 encoding is not available");
  }

  const [canvas, ctx] = newCanvas();
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const source = new CanvasSource(canvas, { codec: "avc", quality });
  output.addVideoTrack(source, { frameRate: FPS });
  await output.start();
  try {
    const frames = Math.round(film.seconds * FPS);
    for (let i = 0; i < frames; i++) {
      signal.throwIfAborted();
      film.render(ctx, i / FPS);
      await source.add(i / FPS, 1 / FPS);
      if (i % 5 === 0) {
        onProgress(i / frames);
        // Lets the page repaint and handle a click on Cancel.
        await new Promise((r) => setTimeout(r));
      }
    }
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  }
  if (!target.buffer) throw new Error("The encoder returned no data");
  return new Blob([target.buffer], { type: "video/mp4" });
}

export async function exportStill(film: Film): Promise<Blob> {
  const [canvas, ctx] = newCanvas();
  film.render(ctx, film.seconds);
  return new Promise((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error("The image could not be created"))), "image/png"),
  );
}
