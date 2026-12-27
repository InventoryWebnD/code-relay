"use client";

import { useEffect, useState } from "react";

export type WebbyPose = "star" | "card" | "wave" | "run";

/** native sizes of the loops in /public/brand (rendered from the 3D Webby) */
const RATIO: Record<WebbyPose, number> = { star: 0.704, card: 0.628, wave: 0.582, run: 0.593 };

/** Webby as a looping sprite; a still frame for people who prefer less motion. */
export function WebbySprite({ pose, className = "", alt = "" }: { pose: WebbyPose; className?: string; alt?: string }) {
  return (
    <picture>
      <source srcSet={`/brand/webby-${pose}-still.webp`} media="(prefers-reduced-motion: reduce)" />
      <img src={`/brand/webby-${pose}.webp`} alt={alt} loading="lazy" decoding="async" draggable={false} className={className} style={{ aspectRatio: RATIO[pose] }} />
    </picture>
  );
}

/**
 * Webby sitting on the top edge of whatever follows, legs dangling over it,
 * with a speech bubble beside him. Place inside a `relative` box that leaves
 * room above the card (see WEBBY_ROOM).
 */
export const WEBBY_ROOM = "pt-[116px] sm:pt-[172px]";

export function WebbyPerch({ pose, lines, say }: { pose: WebbyPose; lines: string[]; /** overrides the rotation, e.g. a thank-you */ say?: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (lines.length < 2 || say) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setI((v) => (v + 1) % lines.length);
    }, 5200);
    return () => window.clearInterval(id);
  }, [lines.length, say]);
  const text = say ?? lines[i];

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-[116px] items-end justify-end gap-2 pr-3 sm:h-[172px] sm:pr-7">
      <div className="mb-[38px] flex min-w-0 flex-1 justify-end sm:mb-[64px]">
        <p key={text} className="webby-say relative max-w-[300px] rounded-[18px] border-2 border-[var(--ink)] bg-[var(--paper)] px-4 py-2.5 text-[14px] font-semibold leading-snug text-[var(--ink)] sm:text-[15px]">
          {text}
          <span aria-hidden className="absolute -right-[7px] bottom-3 h-3 w-3 rotate-45 border-r-2 border-t-2 border-[var(--ink)] bg-[var(--paper)]" />
        </p>
      </div>
      {/* 20% of the sprite is shin: that part hangs in front of the card */}
      <div className="w-auto shrink-0 translate-y-[21%]">
        <WebbySprite pose={pose} className="h-[134px] w-auto max-w-none [filter:drop-shadow(0_0_1.2px_rgba(246,240,232,0.75))_drop-shadow(0_8px_10px_rgba(21,6,11,0.28))] sm:h-[198px]" />
      </div>
    </div>
  );
}
