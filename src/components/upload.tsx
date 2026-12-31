"use client";

import { useRef, useState, type DragEvent } from "react";
import { filesFromDrop, filesFromInput, type PickedFile } from "@/lib/archive/source";

interface Props {
  onFiles: (files: PickedFile[]) => void;
  progress: number | null;
  error: string | null;
}

export function Upload({ onFiles, progress, error }: Props) {
  const zip = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const busy = progress !== null;

  const drop = async (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (!busy) onFiles(await filesFromDrop(e.dataTransfer));
  };

  const picked = (input: HTMLInputElement) => {
    if (input.files) onFiles(filesFromInput(input.files));
    // Lets the same file be chosen again after an error.
    input.value = "";
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => void drop(e)}
      className={`mt-8 rounded-3xl p-6 text-ink sm:p-8 ${over ? "bg-white" : "bg-sun"}`}
    >
      {busy ? (
        <div role="status">
          <p className="text-xl font-bold">Reading your year, {Math.round(progress * 100)}%</p>
          <div className="mt-4 h-4 overflow-hidden rounded-full bg-white">
            <div className="h-full bg-ink" style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
      ) : (
        <>
          <p className="text-xl font-bold">Drop your Strava export here</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="btn bg-ink text-white" onClick={() => zip.current?.click()}>
              Choose zip file
            </button>
            <button className="btn border-2 border-ink" onClick={() => folder.current?.click()}>
              Choose unzipped folder
            </button>
          </div>
        </>
      )}
      {error && !busy && (
        <p role="alert" className="mt-4 rounded-xl bg-white p-4 font-medium">
          {error}
        </p>
      )}
      <input ref={zip} id="zip" type="file" accept=".zip,application/zip" hidden onChange={(e) => picked(e.target)} />
      <input ref={folder} id="folder" type="file" webkitdirectory="" hidden onChange={(e) => picked(e.target)} />
    </div>
  );
}
