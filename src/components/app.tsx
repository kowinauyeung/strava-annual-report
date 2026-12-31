"use client";

import { useCallback, useState } from "react";
import { ArchiveError, parseActivities, type Activity } from "@/lib/archive/activities";
import { openArchive, type ArchiveSource, type PickedFile } from "@/lib/archive/source";
import { buildReport, yearsIn, type Report } from "@/lib/report";
import { Landing } from "./landing";
import { Studio } from "./studio";

interface Library {
  source: ArchiveSource;
  activities: Activity[];
  years: number[];
}

export function App() {
  const [library, setLibrary] = useState<Library | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const makeReport = useCallback(async (lib: Library, year: number) => {
    setProgress(0);
    try {
      setReport(await buildReport(lib.activities, year, lib.source, (done, total) => setProgress(done / total)));
    } finally {
      setProgress(null);
    }
  }, []);

  const open = useCallback(
    async (files: PickedFile[]) => {
      if (!files.length) return;
      setError(null);
      setProgress(0);
      try {
        const source = await openArchive(files);
        const csv = await source.read("activities.csv");
        const activities = parseActivities(new TextDecoder().decode(csv ?? undefined));
        const years = yearsIn(activities);
        if (!years.length) throw new ArchiveError("This export has no activities in it.");
        const lib = { source, activities, years };
        setLibrary(lib);
        await makeReport(lib, years[0]);
        window.scrollTo(0, 0);
      } catch (e) {
        setProgress(null);
        if (!(e instanceof ArchiveError)) console.error(e);
        setError(e instanceof ArchiveError ? e.message : "Something in this export couldn't be read. Try downloading it again.");
      }
    },
    [makeReport],
  );

  if (library && report) {
    return (
      <Studio
        key={report.year}
        report={report}
        years={library.years}
        progress={progress}
        onYear={(year) => void makeReport(library, year)}
        onReset={() => {
          setLibrary(null);
          setReport(null);
        }}
      />
    );
  }
  return <Landing onFiles={open} progress={progress} error={error} />;
}
