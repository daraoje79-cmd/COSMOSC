"use client";

import { useEffect, useState } from "react";

export type ViewerMedia = {
  id: string;
  kind: "image" | "video";
  url: string;
  width: number | null;
  height: number | null;
};

export function MediaViewer({ media }: { media: ViewerMedia[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenIndex(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openIndex]);

  if (media.length === 0) return null;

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