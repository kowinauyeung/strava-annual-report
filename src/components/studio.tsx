"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { exportMp4, exportStill, ExportUnsupportedError } from "@/lib/film/export";
import type { Scene, SceneId } from "@/lib/film/scenes";
import type { Report } from "@/lib/report";
import { Player } from "./player";
import { useFilm } from "./use-film";

interface Props {
  report: Report;
  years: number[];
  progress: number | null;
  onYear: (year: number) => void;
  onReset: () => void;
}

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// Hosting request logs count finished videos by this file, so every request must skip the browser cache.
function countVideo(): void {
  fetch("/made.txt", { cache: "no-store", keepalive: true }).catch(() => {});
}

const canShare = (file: File): boolean => navigator.canShare?.({ files: [file] }) ?? false;

export function Studio({ report, years, progress, onYear, onReset }: Props) {
  const [hidden, setHidden] = useState<ReadonlySet<SceneId>>(new Set());
  const { film, scenes } = useFilm(report, hidden);
  const [scene, setScene] = useState<Scene | null>(null);
  const [encoding, setEncoding] = useState<number | null>(null);
  const [video, setVideo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const busy = encoding !== null || progress !== null;

  useEffect(() => () => abort.current?.abort(), []);

  const shareable = useMemo(() => video !== null && canShare(video), [video]);
  const onScene = useCallback((s: Scene) => setScene(s), []);

  const toggle = (id: SceneId) => {
    const next = new Set(hidden);
    if (!next.delete(id)) next.add(id);
    setHidden(next);
    setVideo(null);
  };

  const makeVideo = async () => {
    if (!film) return;
    const controller = new AbortController();
    abort.current = controller;
    setError(null);
    setEncoding(0);
    try {
      const blob = await exportMp4(film, setEncoding, controller.signal);
      setVideo(new File([blob], `my-${report.year}-in-one-line.mp4`, { type: blob.type }));
      countVideo();
    } catch (e) {
      if (controller.signal.aborted) return;
      console.error(e);
      setError(
        e instanceof ExportUnsupportedError
          ? "This browser can't create MP4 video. Try the latest Chrome, Edge or Safari."
          : "The video couldn't be created. Close other tabs and try again.",
      );
    } finally {
      setEncoding(null);
    }
  };

  const saveStill = async () => {
    if (!film) return;
    setError(null);
    try {
      const blob = await exportStill(film);
      download(new File([blob], `my-${report.year}-in-one-line.png`, { type: blob.type }));
    } catch (e) {
      console.error(e);
      setError("The image couldn't be created. Try again.");
    }
  };

  const share = async () => {
    if (!video) return;
    try {
      await navigator.share({ files: [video] });
    } catch (e) {
      // AbortError only means the share sheet was closed.
      if ((e as DOMException).name !== "AbortError") setError("Sharing didn't work. Download the video instead.");
    }
  };

  return (
    <main
      className="min-h-dvh px-5 py-8 sm:px-10 lg:py-12"
      style={{ background: scene?.background ?? "#1f3fe0", color: scene?.foreground ?? "#fff" }}
    >
      <div className="mx-auto grid max-w-5xl items-start gap-10 md:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-16">
        <div className="mx-auto w-full max-w-[380px]">
          <Player film={film} label={`Video of your ${report.year}`} controls onScene={onScene} />
        </div>

        <div>
          <h1 className="font-display text-6xl leading-none font-black sm:text-7xl">Your {report.year}</h1>
          {years.length > 1 && (
            <label className="mt-5 flex items-center gap-3 font-bold">
              Year
              <select
                id="year"
                value={report.year}
                disabled={busy}
                onChange={(e) => onYear(Number(e.target.value))}
                className="min-h-12 rounded-full border-r-12 border-transparent bg-white pl-5 text-base text-ink"
              >
                {years.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
              {progress !== null && <span role="status">Reading, {Math.round(progress * 100)}%</span>}
            </label>
          )}

          <div className="mt-6 rounded-3xl bg-white p-6 text-ink">
            {encoding !== null ? (
              <div role="status">
                <p className="text-lg font-bold">Making your video, {Math.round(encoding * 100)}%</p>
                <div className="mt-3 h-4 overflow-hidden rounded-full bg-paper">
                  <div className="h-full bg-cobalt" style={{ width: `${encoding * 100}%` }} />
                </div>
                <button className="btn mt-4 border-2 border-ink" onClick={() => abort.current?.abort()}>
                  Cancel
                </button>
              </div>
            ) : video ? (
              <>
                <p className="text-lg font-bold">Your video is ready</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {shareable && (
                    <button className="btn bg-cobalt text-white" onClick={() => void share()}>
                      Share
                    </button>
                  )}
                  <button
                    className={`btn ${shareable ? "border-2 border-ink" : "bg-cobalt text-white"}`}
                    onClick={() => download(video)}
                  >
                    Download MP4
                  </button>
                </div>
                <p className="mt-4">
                  On a phone, save or share it to Instagram and pick Story. On a computer, download it and send it to
                  your phone.
                </p>
              </>
            ) : (
              <div className="flex flex-wrap gap-3">
                <button className="btn bg-cobalt text-white" disabled={!film || busy} onClick={() => void makeVideo()}>
                  Make video
                </button>
                <button className="btn border-2 border-ink" disabled={!film || busy} onClick={() => void saveStill()}>
                  Save last frame as image
                </button>
              </div>
            )}
            {error && (
              <p role="alert" className="mt-4 font-medium text-[#b3200f]">
                {error}
              </p>
            )}
          </div>

          <fieldset className="mt-6 rounded-3xl bg-white p-6 text-ink" disabled={busy}>
            <legend className="sr-only">Scenes in your video</legend>
            <p className="text-lg font-bold">Scenes{film && `, ${Math.round(film.seconds)} seconds`}</p>
            <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
              {scenes.map((s) => (
                <label key={s.id} className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input
                    id={`scene-${s.id}`}
                    type="checkbox"
                    className="size-5 accent-cobalt"
                    checked={!hidden.has(s.id)}
                    disabled={!hidden.has(s.id) && scenes.length - hidden.size === 1}
                    onChange={() => toggle(s.id)}
                  />
                  {s.label}
                </label>
              ))}
            </div>
            <p className="mt-3 text-sm leading-relaxed">
              Routes are drawn without a map, but people who know your area may recognise them. Untick a scene to leave
              it out.
            </p>
          </fieldset>

          <button className="btn mt-6 border-2 border-current" disabled={busy} onClick={onReset}>
            Use a different export
          </button>
        </div>
      </div>
    </main>
  );
}
