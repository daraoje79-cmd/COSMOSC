"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export type ViewerMedia = {
  id: string;
  kind: "image" | "video";
  url: string;
  width: number | null;
  height: number | null;
};

const DATA_SAVER_KEY = "cosmosc:data-saver";

export function MediaViewer({ media }: { media: ViewerMedia[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [dataSaver, setDataSaver] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const sync = () => {
      try {
        setDataSaver(localStorage.getItem(DATA_SAVER_KEY) === "1");
      } catch {
        // ignore
      }
    };
    sync();
    window.addEventListener("cosmosc:data-saver", sync);
    return () => window.removeEventListener("cosmosc:data-saver", sync);
  }, []);

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenIndex(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openIndex]);

  if (media.length === 0) return null;

  if (dataSaver && !revealed) {
    const isVideo = media.some((m) => m.kind === "video");
    return (
      <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
        <span>
          Data saver is on ({isVideo ? "1 video" : `${media.length} image(s)`})
        </span>
        <Button
          type="button"
          size="xs"
          variant="secondary"
          onClick={() => setRevealed(true)}
        >
          Load media
        </Button>
      </div>
    );
  }

  const video = media.find((m) => m.kind === "video");
  if (video) {
    return (
      <video
        src={video.url}
        controls
        playsInline
        preload="metadata"
        className="max-h-[70vh] w-full rounded-lg bg-black"
      />
    );
  }

  return (
    <>
      <ul
        className={
          media.length === 1 ? "grid grid-cols-1 gap-2" : "grid grid-cols-2 gap-2"
        }
      >
        {media.map((m, i) => (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => setOpenIndex(i)}
              className="block w-full overflow-hidden rounded-lg"
              aria-label="View image full size"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={m.url}
                alt=""
                loading="lazy"
                width={m.width ?? undefined}
                height={m.height ?? undefined}
                className="max-h-96 w-full object-cover"
              />
            </button>
          </li>
        ))}
      </ul>

      {openIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setOpenIndex(null)}
        >
          <button
            type="button"
            aria-label="Close"
            className="absolute right-4 top-4 rounded-full bg-card px-3 py-1 text-sm"
            onClick={() => setOpenIndex(null)}
          >
            Close
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={media[openIndex].url}
            alt=""
            className="max-h-full max-w-full object-contain"
          />
        </div>
      )}
    </>
  );
}
