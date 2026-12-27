"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./icons";
import { useDash } from "./store";

export function Card({ children, className = "", as: Tag = "section" }: { children: React.ReactNode; className?: string; as?: "section" | "div" | "li" }) {
  const bg = /(^| )bg-/.test(className) ? "" : "bg-[var(--paper)]";
  return <Tag className={`rounded-[22px] border-2 border-[var(--ink)] ${bg} ${className}`}>{children}</Tag>;
}

export function Title({ children, sub, action }: { children: React.ReactNode; sub?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-[28px] !normal-case !leading-[1.05]">{children}</h1>
        {sub && <p className="mt-1.5 text-[15px] text-[var(--ink)]/70">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

const TONES = {
  crimson: "bg-[var(--crimson)] text-[var(--cream)]",
  sun: "bg-[var(--sun)] text-[var(--ink)]",
  ink: "bg-[var(--ink)] text-[var(--cream)]",
  paper: "bg-[var(--paper)] text-[var(--ink)]",
  teal: "bg-[var(--teal)] text-[var(--ink)]",
} as const;

export function Btn({ tone = "crimson", className = "", busy, children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof TONES; busy?: boolean }) {
  return (
    <button {...p} disabled={p.disabled || busy} className={`dash-press inline-flex min-h-[50px] items-center justify-center gap-2.5 rounded-2xl border-2 border-[var(--ink)] px-5 py-3 text-[15px] font-bold disabled:opacity-50 ${TONES[tone]} ${className}`}>
      {busy ? "One moment…" : children}
    </button>
  );
}

export function Chip({ on, children, onClick, color }: { on: boolean; children: React.ReactNode; onClick: () => void; color?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`dash-press flex min-h-[42px] shrink-0 items-center gap-2 rounded-full border-2 border-[var(--ink)] px-4 text-[14px] font-bold ${on ? "bg-[var(--ink)] text-[var(--cream)]" : "bg-[var(--paper)]"}`}
    >
      {color && <span className="h-2.5 w-2.5 rounded-full ring-1 ring-[var(--ink)]/30" style={{ background: color }} />}
      {children}
    </button>
  );
}

/** a row of chips that scrolls sideways, edge to edge on phones */
export const ChipRow = ({ children, label }: { children: React.ReactNode; label: string }) => (
  <div role="group" aria-label={label} className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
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
    <div className="flex items-center gap-3 border-t-2 border-[var(--ink)]/10 py-3 first:border-t-0">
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
          className="dash-press grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-[var(--ink)]"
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
      className={`dash-sheet fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[28px] border-2 border-[var(--ink)] bg-[var(--cream)] p-0 text-[var(--ink)] sm:inset-0 sm:m-auto sm:h-fit sm:rounded-[28px] ${wide ? "sm:max-w-[640px]" : "sm:max-w-[460px]"}`}
    >
      {open && (
        <div className="px-5 pb-[calc(24px+env(safe-area-inset-bottom))] pt-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id={id} className="font-display text-[20px] !normal-case !leading-tight">
              {title}
            </h2>
            <button type="button" onClick={onClose} aria-label="Close" className="dash-press grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--paper)]">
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
export const inputClass = "w-full rounded-2xl border-2 border-[var(--ink)] bg-[var(--paper)] px-4 py-3 text-[16px] outline-none placeholder:text-[var(--ink)]/40 focus-visible:border-[var(--crimson)] focus-visible:ring-4 focus-visible:ring-[var(--crimson)]/15";

export function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[22px] border-2 border-dashed border-[var(--ink)]/25 px-6 py-9 text-center">
      <p className="font-display text-[17px] !normal-case !leading-tight">{title}</p>
      <p className="mx-auto mt-2 max-w-[34ch] text-[15px] text-[var(--ink)]/70">{children}</p>
    </div>
  );
}
