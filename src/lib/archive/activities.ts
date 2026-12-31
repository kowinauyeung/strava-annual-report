import { parseCsv } from "./csv";

export interface Activity {
  /** Start time in the viewer's time zone. */
  date: Date;
  name: string;
  type: string;
  gear: string;
  tags: string[];
  file: string;
  distanceKm: number;
  movingSec: number;
  elapsedSec: number;
  climbM: number;
  descentM: number;
  steps: number;
}

export class ArchiveError extends Error {}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Strava writes start times in UTC, e.g. "Nov 29, 2020, 2:52:05 AM". */
export function parseStravaDate(value: string): Date | null {
  const m = /^(\w{3})\w* (\d{1,2}), (\d{4}),? (\d{1,2}):(\d{2}):(\d{2})\s*([AP]M)?$/i.exec(value.trim());
  if (!m) return null;
  const month = MONTHS.indexOf(m[1]);
  if (month < 0) return null;
  let hour = Number(m[4]);
  if (m[7]) hour = (hour % 12) + (m[7].toUpperCase() === "PM" ? 12 : 0);
  return new Date(Date.UTC(Number(m[3]), month, Number(m[2]), hour, Number(m[5]), Number(m[6])));
}

const num = (value: string | undefined): number => Number(value) || 0;

export function parseActivities(csv: string): Activity[] {
  const [header, ...rows] = parseCsv(csv);
  if (!header) throw new ArchiveError("activities.csv is empty.");

  const first = (name: string) => header.indexOf(name);
  // Repeated columns: the first copy is rounded and in display units, the last is in metres and seconds.
  const last = (name: string) => header.lastIndexOf(name);
  const col = {
    date: first("Activity Date"),
    name: first("Activity Name"),
    type: first("Activity Type"),
    gear: first("Activity Gear"),
    file: first("Filename"),
    tag: first("Tag"),
    distance: last("Distance"),
    moving: last("Moving Time"),
    elapsed: last("Elapsed Time"),
    climb: first("Elevation Gain"),
    descent: first("Elevation Loss"),
    steps: first("Total Steps"),
  };
  if ([col.date, col.type, col.distance, col.moving].some((i) => i < 0)) {
    throw new ArchiveError(
      "This export isn't in English, so its columns can't be read. Set Strava's language to English, request a new download, and try again.",
    );
  }

  const activities = rows.flatMap((row): Activity[] => {
    const date = parseStravaDate(row[col.date] ?? "");
    if (!date) return [];
    return [
      {
        date,
        name: row[col.name] ?? "",
        type: row[col.type] ?? "",
        gear: row[col.gear]?.trim() ?? "",
        tags: (row[col.tag] ?? "").split("|").filter(Boolean),
        file: row[col.file] ?? "",
        distanceKm: num(row[col.distance]) / 1000,
        movingSec: num(row[col.moving]),
        elapsedSec: num(row[col.elapsed]),
        climbM: num(row[col.climb]),
        descentM: num(row[col.descent]),
        steps: num(row[col.steps]),
      },
    ];
  });
  if (rows.length > 0 && activities.length === 0) {
    throw new ArchiveError(
      "The dates in this export can't be read. Set Strava's language to English, request a new download, and try again.",
    );
  }
  return activities.sort((a, b) => a.date.getTime() - b.date.getTime());
}
