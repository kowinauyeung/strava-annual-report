import { describe, expect, it } from "vitest";
import { ArchiveError, parseActivities, parseStravaDate } from "./archive/activities";
import { parseCsv } from "./archive/csv";
import type { ArchiveSource } from "./archive/source";
import { parseFit, parseGpx, parseTcx } from "./archive/track";
import { resample } from "./film/geometry";
import { yearPath } from "./film/shapes";
import { buildReport, longestStreak, toShape } from "./report";

const HEADER =
  "Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Activity Gear,Filename,Elapsed Time,Moving Time,Distance,Elevation Gain,Tag";
const row = (date: string, name: string, o: { m?: number; sec?: number; tag?: string; file?: string } = {}) =>
  `1,"${date}","${name}",Run,1,999,Shoe,${o.file ?? ""},${(o.sec ?? 600) + 5},${o.sec ?? 600},${o.m ?? 0},10,${o.tag ?? ""}`;
const empty: ArchiveSource = { read: async () => null };

describe("csv", () => {
  it("keeps quoted commas, quotes and newlines", () => {
    expect(parseCsv('\ufeffa,b\r\n"x, ""y""\nz",2\n')).toEqual([["a", "b"], ['x, "y"\nz', "2"]]);
  });
});

describe("activities", () => {
  it("reads dates as UTC", () => {
    expect(parseStravaDate("Nov 29, 2020, 12:52:05 AM")?.toISOString()).toBe("2020-11-29T00:52:05.000Z");
    expect(parseStravaDate("Sep 1, 2026, 12:00:00 PM")?.toISOString()).toBe("2026-09-01T12:00:00.000Z");
    expect(parseStravaDate("2020/11/29 2:52:05")).toBeNull();
  });
  it("uses the metric copy of repeated columns", () => {
    const [a] = parseActivities([HEADER, row("Jun 5, 2026, 3:00:00 AM", "x", { m: 5200 })].join("\n"));
    expect(a.distanceKm).toBe(5.2);
    expect(a.elapsedSec).toBe(605);
  });
  it("explains a non-English export", () => {
    expect(() => parseActivities("アクティビティID,アクティビティ日\n1,2")).toThrow(ArchiveError);
  });
});

describe("tracks", () => {
  it("reads GPX and TCX", () => {
    expect(parseGpx('<trkpt lon="139.7" lat="35.6"><ele>4.5</ele></trkpt><trkpt lat="1" lon="-2"/>')).toEqual([
      { lat: 35.6, lon: 139.7, ele: 4.5 },
      { lat: 1, lon: -2, ele: null },
    ]);
    expect(
      parseTcx("<Trackpoint><Position><LatitudeDegrees>1</LatitudeDegrees><LongitudeDegrees>2</LongitudeDegrees></Position></Trackpoint>"),
    ).toEqual([{ lat: 1, lon: 2, ele: null }]);
  });
  it("reads FIT records and skips missing positions", () => {
    const data = [
      0x40, 0, 0, 20, 0, 3, 0, 4, 0x85, 1, 4, 0x85, 2, 2, 0x84,
      0, 0, 0, 0, 0x40, 0, 0, 0, 0x20, 0xc4, 0x09,
      0, 0xff, 0xff, 0xff, 0x7f, 0xff, 0xff, 0xff, 0x7f, 0xff, 0xff,
    ];
    const head = [12, 0x20, 0, 0, data.length, 0, 0, 0, 0x2e, 0x46, 0x49, 0x54];
    expect(parseFit(new Uint8Array([...head, ...data]))).toEqual([{ lat: 90, lon: 45, ele: 0 }]);
  });
  it("turns a track into a centred shape without coordinates", () => {
    const shape = toShape([{ lat: 35, lon: 139, ele: null }, { lat: 35.1, lon: 139, ele: null }], 3);
    expect(shape?.map((p) => p.map(Math.round))).toEqual([[0, 100], [0, 0], [0, -100]].map((p) => p.map((v) => v + 0)));
    expect(toShape([{ lat: 35, lon: 139, ele: null }, { lat: 35, lon: 139, ele: null }], 3)).toBeNull();
  });
});

describe("report", () => {
  it("falls back when there is no race, GPS or last year", async () => {
    const list = parseActivities([HEADER, row("Jun 5, 2026, 3:00:00 AM", "short", { m: 5000 }), row("Jun 6, 2026, 3:00:00 AM", "long", { m: 9000 })].join("\n"));
    const r = await buildReport(list, 2026, empty);
    expect(r).toMatchObject({ km: 14, routes: [], climbs: [], highlight: { isRace: false, name: "long", route: null } });
    expect(r.lastYear.at(-1)).toBe(0);
  });
  it("prefers a race and uses its elapsed time", async () => {
    const list = parseActivities([HEADER, row("Jun 5, 2026, 3:00:00 AM", "race", { m: 5000, tag: "running|race" }), row("Jun 6, 2026, 3:00:00 AM", "long", { m: 9000 })].join("\n"));
    expect((await buildReport(list, 2026, empty)).highlight).toMatchObject({ isRace: true, name: "race", seconds: 605 });
  });
  it("measures a year without distance in hours", async () => {
    const r = await buildReport(parseActivities([HEADER, row("Jun 5, 2026, 3:00:00 AM", "gym", { sec: 7200 })].join("\n")), 2026, empty);
    expect(r.unit).toBe("hours");
    expect(r.thisYear.at(-1)).toBe(2);
    expect(r.highlight).toBeNull();
  });
  it("leaves out climbs whose altitude jumped", async () => {
    const gpx = (top: number) =>
      Array.from({ length: 80 }, (_, i) => `<trkpt lat="${35 + i / 1000}" lon="139"><ele>${i === 40 ? top : 5}</ele></trkpt>`).join("");
    const csv = [HEADER, row("Jun 5, 2026, 3:00:00 AM", "x", { m: 5000, file: "a.gpx" }).replace(",10,", ",60,")].join("\n");
    const climbs = async (top: number) =>
      (await buildReport(parseActivities(csv), 2026, { read: async () => new TextEncoder().encode(gpx(top)) })).climbs.length;
    expect(await climbs(60)).toBe(1);
    expect(await climbs(900)).toBe(0);
  });
  it("finds the longest streak", () => {
    expect(longestStreak([9, 1, 2, 3, 8])).toEqual({ start: 1, length: 3 });
  });
});

describe("geometry", () => {
  it("spaces points evenly", () => {
    expect(resample([[0, 0], [1, 0], [10, 0]], 3)).toEqual([[0, 0], [5, 0], [10, 0]]);
  });
  it("draws every digit", () => {
    for (const y of [2026, 2013, 2045, 2078, 2009]) expect(yearPath(y)).toMatch(/^M[\d. LC-]+$/);
  });
});
