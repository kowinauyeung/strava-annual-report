"use client";

import { useEffect, useState } from "react";
import { resetConsent } from "@/lib/analytics";
import type { PickedFile } from "@/lib/archive/source";
import type { SceneId } from "@/lib/film/scenes";
import type { Report } from "@/lib/report";
import { sampleReport } from "@/lib/sample";
import { ExportGuide } from "./export-guide";
import { Player } from "./player";
import { Upload } from "./upload";
import { useFilm } from "./use-film";

const NONE: ReadonlySet<SceneId> = new Set();

interface Props {
  onFiles: (files: PickedFile[]) => void;
  progress: number | null;
  error: string | null;
}

export function Landing({ onFiles, progress, error }: Props) {
  const [sample, setSample] = useState<Report | null>(null);
  useEffect(() => setSample(sampleReport(new Date().getFullYear())), []);
  const { film } = useFilm(sample, NONE);

  return (
    <main>
      <section className="bg-cobalt px-5 py-10 text-white sm:px-10 lg:py-14">
        <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,320px)] lg:gap-20">
          <div>
            <h1 className="font-display text-6xl leading-[0.95] font-black text-balance sm:text-7xl lg:text-8xl">
              Your year in one line
            </h1>
            <p className="mt-5 max-w-[52ch] text-lg">
              Turn your Strava export into a video for Instagram Stories, drawn from your own routes, climbs and
              races.
            </p>
            <Upload onFiles={onFiles} progress={progress} error={error} />
            <p className="mt-4 max-w-[52ch]">
              Your files are read in this browser and never uploaded.{" "}
              <a href="#export" className="font-bold underline underline-offset-4">
                How to get your export
              </a>
            </p>
          </div>
          <figure className="mx-auto w-full max-w-[320px]">
            <Player film={film} label="Sample video made from invented data" />
            <figcaption className="mt-3 text-center text-sm">Sample with invented data</figcaption>
          </figure>
        </div>
      </section>
      <ExportGuide />
      <footer className="px-5 py-8 text-center text-sm sm:px-10">
        <p>Not affiliated with or endorsed by Strava.</p>
        <button className="mt-1 min-h-11 cursor-pointer underline underline-offset-4" onClick={resetConsent}>
          Change analytics choice
        </button>
      </footer>
    </main>
  );
}
