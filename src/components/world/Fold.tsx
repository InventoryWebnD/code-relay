"use client";

import { useId, useState } from "react";

const Plus = ({ open }: { open: boolean }) => (
  <span aria-hidden className={`relative block h-4 w-4 transition-transform duration-300 ${open ? "rotate-45" : ""}`}>
    <span className="absolute left-0 top-1/2 h-[2.5px] w-4 -translate-y-1/2 rounded bg-current" />
    <span className="absolute left-1/2 top-0 h-4 w-[2.5px] -translate-x-1/2 rounded bg-current" />
  </span>
);

/** A row whose detail folds behind a + on phones. From `sm` up it is a plain row, always open. */
export function FoldRow({ lead, title, name, detail, after, className = "", style }: { lead: React.ReactNode; title: React.ReactNode; name: string; detail: React.ReactNode; after?: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={`row-flood group ${className}`} style={style}>
      {lead}
      {title}
      <div id={id} className={`max-sm:col-start-2 max-sm:pr-8 ${open ? "" : "max-sm:hidden"}`}>
        {detail}
      </div>
      {after}
      <button type="button" aria-expanded={open} aria-controls={id} aria-label={name} onClick={() => setOpen((v) => !v)} className="absolute inset-0 z-[1] flex justify-end pr-2 pt-[18px] sm:hidden">
        <Plus open={open} />
      </button>
    </div>
  );
}

/** Long copy: three lines and "Read more" on phones, all of it from `sm` up. */
export function ReadMore({ children, name, className = "" }: { children: React.ReactNode; name: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      <div className={open ? "" : "max-sm:line-clamp-3"}>{children}</div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="min-h-[40px] text-[15px] font-semibold underline underline-offset-4 sm:hidden">
        {open ? "Show less" : "Read more"} <span className="sr-only">about {name}</span>
      </button>
    </div>
  );
}
