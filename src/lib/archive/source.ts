import { BlobReader, Uint8ArrayWriter, ZipReader, type FileEntry } from "@zip.js/zip.js";
import { ArchiveError } from "./activities";

export interface ArchiveSource {
  /** Path is relative to the folder that holds activities.csv. */
  read(path: string): Promise<Uint8Array<ArrayBuffer> | null>;
}

export interface PickedFile {
  path: string;
  file: File;
}

const CSV = "activities.csv";
const NOT_FOUND =
  "No activities.csv in there. Choose the zip Strava emailed you, or the whole folder if your computer unzipped it.";

/** The export may sit inside a wrapper folder, so take the shallowest activities.csv. */
function findRoot(paths: Iterable<string>): string {
  const hits = [...paths].filter((p) => p === CSV || p.endsWith(`/${CSV}`)).sort((a, b) => a.length - b.length);
  if (!hits.length) throw new ArchiveError(NOT_FOUND);
  return hits[0].slice(0, -CSV.length);
}

async function openZip(file: File): Promise<ArchiveSource> {
  const reader = new ZipReader(new BlobReader(file));
  const entries = new Map<string, FileEntry>();
  try {
    for (const entry of await reader.getEntries()) if (!entry.directory) entries.set(entry.filename, entry);
  } catch {
    throw new ArchiveError("That zip can't be opened. It may not have finished downloading.");
  }
  const root = findRoot(entries.keys());
  return {
    async read(path) {
      const entry = entries.get(root + path);
      return entry ? new Uint8Array(await entry.getData(new Uint8ArrayWriter())) : null;
    },
  };
}

function openFolder(picked: PickedFile[]): ArchiveSource {
  const files = new Map(picked.map(({ path, file }) => [path, file]));
  const root = findRoot(files.keys());
  return {
    async read(path) {
      const file = files.get(root + path);
      return file ? new Uint8Array(await file.arrayBuffer()) : null;
    },
  };
}

export async function openArchive(picked: PickedFile[]): Promise<ArchiveSource> {
  if (picked.length === 1 && /\.zip$/i.test(picked[0].file.name)) return openZip(picked[0].file);
  return openFolder(picked);
}

const entryFile = (entry: FileSystemFileEntry) => new Promise<File>((ok, fail) => entry.file(ok, fail));

async function walk(entry: FileSystemEntry): Promise<PickedFile[]> {
  if (entry.isFile) return [{ path: entry.fullPath.slice(1), file: await entryFile(entry as FileSystemFileEntry) }];
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  const children: FileSystemEntry[] = [];
  // readEntries returns results in batches and signals the end with an empty one.
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((ok, fail) => reader.readEntries(ok, fail));
    if (!batch.length) break;
    children.push(...batch);
  }
  return (await Promise.all(children.map(walk))).flat();
}

export async function filesFromDrop(data: DataTransfer): Promise<PickedFile[]> {
  // Entries must be taken before the first await: the browser clears the item list afterwards.
  const entries = [...data.items].map((i) => i.webkitGetAsEntry()).filter((e): e is FileSystemEntry => e !== null);
  return (await Promise.all(entries.map(walk))).flat();
}

export const filesFromInput = (list: FileList): PickedFile[] =>
  [...list].map((file) => ({ path: file.webkitRelativePath || file.name, file }));
