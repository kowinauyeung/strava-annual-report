export interface TrackPoint {
  lat: number;
  lon: number;
  ele: number | null;
}

const RECORD = 20;
const SEMICIRCLE = 180 / 2 ** 31;

interface FieldDef {
  id: number;
  size: number;
}
interface MessageDef {
  littleEndian: boolean;
  global: number;
  fields: FieldDef[];
  extraBytes: number;
}

/** Reads position and altitude from FIT record messages, skipping everything else. */
export function parseFit(bytes: Uint8Array): TrackPoint[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerSize = view.getUint8(0);
  const end = Math.min(bytes.length, headerSize + view.getUint32(4, true));
  const defs = new Map<number, MessageDef>();
  const points: TrackPoint[] = [];
  let p = headerSize;

  while (p < end) {
    const head = view.getUint8(p++);
    const compressed = (head & 0x80) !== 0;
    const local = compressed ? (head >> 5) & 3 : head & 15;

    if (!compressed && head & 0x40) {
      const littleEndian = view.getUint8(p + 1) === 0;
      const global = view.getUint16(p + 2, littleEndian);
      const count = view.getUint8(p + 4);
      p += 5;
      const fields: FieldDef[] = [];
      for (let i = 0; i < count; i++, p += 3) fields.push({ id: view.getUint8(p), size: view.getUint8(p + 1) });
      let extraBytes = 0;
      if (head & 0x20) {
        const devCount = view.getUint8(p++);
        for (let i = 0; i < devCount; i++, p += 3) extraBytes += view.getUint8(p + 1);
      }
      defs.set(local, { littleEndian, global, fields, extraBytes });
      continue;
    }

    const def = defs.get(local);
    if (!def) throw new Error("Corrupt FIT file");
    let lat: number | null = null;
    let lon: number | null = null;
    let ele: number | null = null;
    for (const { id, size } of def.fields) {
      if (def.global === RECORD && p + size <= end) {
        const le = def.littleEndian;
        if (id === 0 && size === 4) lat = view.getInt32(p, le);
        else if (id === 1 && size === 4) lon = view.getInt32(p, le);
        else if (id === 78 && size === 4) {
          const v = view.getUint32(p, le);
          if (v !== 0xffffffff) ele = v / 5 - 500;
        } else if (id === 2 && size === 2 && ele === null) {
          const v = view.getUint16(p, le);
          if (v !== 0xffff) ele = v / 5 - 500;
        }
      }
      p += size;
    }
    p += def.extraBytes;
    if (lat !== null && lon !== null && lat !== 0x7fffffff && lon !== 0x7fffffff) {
      points.push({ lat: lat * SEMICIRCLE, lon: lon * SEMICIRCLE, ele });
    }
  }
  return points;
}

const numberIn = (text: string, pattern: RegExp): number | null => {
  const m = pattern.exec(text);
  return m ? Number(m[1]) : null;
};

export function parseGpx(xml: string): TrackPoint[] {
  const points: TrackPoint[] = [];
  for (const m of xml.matchAll(/<trkpt\b([^>]*?)(?:\/>|>([\s\S]*?)<\/trkpt>)/g)) {
    const lat = numberIn(m[1], /\blat=["']([-\d.eE]+)/);
    const lon = numberIn(m[1], /\blon=["']([-\d.eE]+)/);
    if (lat === null || lon === null) continue;
    points.push({ lat, lon, ele: numberIn(m[2] ?? "", /<ele>\s*([-\d.eE]+)/) });
  }
  return points;
}

export function parseTcx(xml: string): TrackPoint[] {
  const points: TrackPoint[] = [];
  for (const m of xml.matchAll(/<Trackpoint\b[^>]*>([\s\S]*?)<\/Trackpoint>/g)) {
    const lat = numberIn(m[1], /<LatitudeDegrees>\s*([-\d.eE]+)/);
    const lon = numberIn(m[1], /<LongitudeDegrees>\s*([-\d.eE]+)/);
    if (lat === null || lon === null) continue;
    points.push({ lat, lon, ele: numberIn(m[1], /<AltitudeMeters>\s*([-\d.eE]+)/) });
  }
  return points;
}

async function gunzip(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function parseTrack(file: string, raw: Uint8Array<ArrayBuffer>): Promise<TrackPoint[]> {
  const gz = file.endsWith(".gz");
  const name = gz ? file.slice(0, -3) : file;
  const bytes = gz ? await gunzip(raw) : raw;
  if (name.endsWith(".fit")) return parseFit(bytes);
  if (name.endsWith(".gpx")) return parseGpx(new TextDecoder().decode(bytes));
  if (name.endsWith(".tcx")) return parseTcx(new TextDecoder().decode(bytes));
  return [];
}
