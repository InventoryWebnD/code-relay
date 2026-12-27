"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./icons";
import { useDash } from "./store";

/** A quiet panel. Lists don't need one: use <Rows>. */
export function Card({ children, className = "", as: Tag = "section" }: { children: React.ReactNode; className?: string; as?: "section" | "div" | "li" }) {
  const bg = /(^| )bg-/.test(className) ? "" : "bg-[var(--paper)]";
  return <Tag className={`rounded-xl ${bg} ${className}`}>{children}</Tag>;
}

/** Hairline list, edge to edge on phones. */
export function Rows({ children, className = "", as: Tag = "ul" }: { children: React.ReactNode; className?: string; as?: "ul" | "ol" | "div" | "dl" }) {
  return <Tag className={`-mx-5 divide-y divide-[var(--line)] border-y border-[var(--line)] px-5 sm:mx-0 sm:px-0 ${className}`}>{children}</Tag>;
}

/** The crimson panel every screen opens with. The last word of a title is sun yellow, like the site. */
export function Title({ children, sub, back, extra, className = "" }: { children: string; sub?: React.ReactNode; back?: () => void; /** sits inside the panel, under the title */ extra?: React.ReactNode; className?: string }) {
  const words = children.split(" ");
  const last = words.length > 1 ? words.pop() : null;
  return (
    <div className={`dash-head relative mb-7 ${className}`}>
      {back && (
        <button type="button" onClick={back} className="-ml-2 mb-1 flex min-h-[44px] items-center gap-1 px-2 text-[16px] font-bold">
          <Icon name="back" className="h-5 w-5" /> More
        </button>
      )}
      <h1 className="font-display text-[clamp(34px,10.4vw,52px)] uppercase !leading-[0.95] [overflow-wrap:anywhere]">
        {words.join(" ")} {last && <span className="text-[var(--sun)]">{last}</span>}
      </h1>
      {sub && <p className="mt-3 max-w-[46ch] text-[17px] text-[var(--chalk)]/85">{sub}</p>}
      {extra}
    </div>
  );
}

const TONES = {
  crimson: "bg-[var(--crimson)]",
  sun: "bg-[var(--sun)]",
  ink: "bg-[var(--ink)] text-[var(--cream)]",
  paper: "bg-transparent ring-2 ring-inset ring-[var(--ink)]/45",
  teal: "bg-[var(--teal)]",
} as const;

export function Btn({ tone = "crimson", className = "", busy, children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof TONES; busy?: boolean }) {
  return (
    <button {...p} disabled={p.disabled || busy} className={`dash-press inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-full px-5 py-3 font-display text-[14px] uppercase leading-tight tracking-[-0.01em] disabled:opacity-50 ${TONES[tone]} ${className}`}>
      {busy ? "One moment…" : children}
    </button>
  );
}

export function Chip({ on, children, onClick, color }: { on: boolean; children: React.ReactNode; onClick: () => void; color?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={`dash-press flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg px-4 text-[15px] font-bold ${on ? "bg-[var(--ink)] text-[var(--cream)]" : "bg-[var(--paper)]"}`}>
      {color && <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />}
      {children}
    </button>
  );
}

/** Two or three choices, one line, the chosen one underlined like a finish line. */
export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: readonly (readonly [T, string])[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="-mx-5 flex gap-6 border-b border-[var(--line)] px-5 sm:mx-0 sm:px-0">
      {items.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={`-mb-px min-h-[48px] border-b-[3px] text-[16px] font-bold ${value === id ? "border-[var(--sun)]" : "border-transparent text-[var(--ink)]/60"}`}>
          {name}
        </button>
      ))}
    </div>
  );
}

/** a row of chips that scrolls sideways, edge to edge on phones */
export const ChipRow = ({ children, label }: { children: React.ReactNode; label: string }) => (
  <div role="group" aria-label={label} className="no-bar -mx-5 flex gap-2 overflow-x-auto px-5 py-1">
    {children}
  </div>
);

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function CopyRow({ label, value, secret }: { label: string; value: string | null; secret?: boolean }) {
  const { toast } = useDash();
  const [shown, setShown] = useState(!secret);
  return (
    <div className="flex items-center gap-3 border-t border-[var(--line)] py-4 first:border-t-0">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-[var(--ink)]/65">{label}</p>
        <p className={`truncate text-[17px] font-bold ${secret ? "font-mono" : ""} ${value ? "" : "text-[var(--ink)]/45"}`}>{value ? (shown ? value : "••••••••") : "Not shared yet"}</p>
      </div>
      {value && secret && (
        <button type="button" onClick={() => setShown((v) => !v)} className="min-h-[44px] px-2 text-[14px] font-bold underline underline-offset-4">
          {shown ? "Hide" : "Show"}
        </button>
      )}
      {value && (
        <button
          type="button"
          aria-label={`Copy ${label}`}
          onClick={async () => toast((await copyText(value)) ? `${label} copied` : "Couldn't copy. Press and hold the text instead.", "good")}
          className="dash-press grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[var(--ink)]/10"
        >
          <Icon name="copy" className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}

/** Bottom sheet on phones, centred dialog on larger screens. */
export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`dash-sheet fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[20px] border-0 field-red p-0 sm:inset-0 sm:m-auto sm:h-fit sm:rounded-[20px] ${wide ? "sm:max-w-[640px]" : "sm:max-w-[460px]"}`}
    >
      {open && (
        <div className="px-5 pb-[calc(24px+env(safe-area-inset-bottom))] pt-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id={id} className="font-display text-[20px] !normal-case !leading-tight">
              {title}
            </h2>
            <button type="button" onClick={onClose} aria-label="Close" className="dash-press grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--ink)]/10">
              <Icon name="close" className="h-5 w-5" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[14px] font-bold">{label}</span>
      {hint && <span className="ml-2 text-[13px] text-[var(--ink)]/60">{hint}</span>}
      <span className="mt-1.5 block">{children}</span>
    </label>
  );
}
/** 16px text: anything smaller makes iOS zoom the page on focus */
export const inputClass = "w-full rounded-xl border border-[var(--ink)]/25 bg-[var(--field)] px-4 py-3.5 text-[16px] text-[var(--ink)] outline-none placeholder:text-[var(--ink)]/45 focus-visible:border-[var(--sun)] focus-visible:ring-2 focus-visible:ring-[var(--sun)]";

export function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-y border-[var(--line)] py-10">
      <p className="font-display text-[20px] !normal-case !leading-tight">{title}</p>
      <p className="mt-2 max-w-[44ch] text-[16px] text-[var(--ink)]/70">{children}</p>
    </div>
  );
}
