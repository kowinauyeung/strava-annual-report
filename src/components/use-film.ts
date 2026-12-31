"use client";

import { useEffect, useMemo, useState } from "react";
import { FILM_FONT, loadFilmFonts } from "@/app/fonts";
import { createFilm, type Film } from "@/lib/film/film";
import { buildScenes, type Scene, type SceneId } from "@/lib/film/scenes";
import type { Report } from "@/lib/report";

const filmText = (r: Report): string =>
  [...r.climbs.map((c) => c.name), r.highlight?.name ?? "", r.shoe?.name ?? ""].join("");

export function useFilm(report: Report | null, hidden: ReadonlySet<SceneId>): { film: Film | null; scenes: Scene[] } {
  const [ready, setReady] = useState<Report | null>(null);

  useEffect(() => {
    if (!report) return;
    let stale = false;
    void loadFilmFonts(filmText(report)).then(() => !stale && setReady(report));
    return () => {
      stale = true;
    };
  }, [report]);

  const scenes = useMemo(() => (ready ? buildScenes(ready) : []), [ready]);
  const film = useMemo(() => {
    const shown = scenes.filter((s) => !hidden.has(s.id));
    return shown.length ? createFilm(shown, FILM_FONT) : null;
  }, [scenes, hidden]);
  return { film, scenes };
}
