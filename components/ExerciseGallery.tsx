"use client";

import { useState } from "react";

export function ExerciseGallery({ images, name }: { images: string[]; name: string }) {
  const [index, setIndex] = useState(0);
  const safeIndex = Math.min(index, Math.max(0, images.length - 1));
  const captions = images.length > 1 ? ["Start position", "Finish position"] : ["Demonstration"];
  return (
    <div className="gallery">
      <div className="gallery-main">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={images[safeIndex]} alt={`${name} — ${captions[safeIndex] ?? "demonstration"}`} width={750} height={500} />
      </div>
      <div className="gallery-thumbs">
        {images.map((src, i) => (
          <button
            key={src}
            type="button"
            className="gallery-thumb"
            aria-pressed={safeIndex === i}
            aria-label={`Show ${captions[i] ?? `image ${i + 1}`}`}
            onClick={() => setIndex(i)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" width={150} height={100} />
          </button>
        ))}
        <span className="gallery-caption">{captions[safeIndex] ?? "Demonstration"}</span>
      </div>
    </div>
  );
}
