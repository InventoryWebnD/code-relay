"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useInstall, type InstallWay } from "@/lib/install";

const STEPS: Record<Exclude<InstallWay, "ready" | "installed">, string[]> = {
  iphone: ["Tap the Share button in your browser", "Scroll down and tap “Add to Home Screen”", "Tap “Add”"],
  inapp: ["Open the menu at the top of this screen", "Choose “Open in browser”", "Tap Install app again there"],
  android: ["Open your browser's menu", "Tap “Install app” or “Add to Home screen”", "Tap “Install”"],
  computer: ["In Chrome or Edge, click the install icon at the end of the address bar", "In Safari on a Mac, choose File, then “Add to Dock”"],
};

/** Installs the site as an app, or shows how on browsers that have no button for it. Gone once installed. */
export default function InstallApp({ children = "Install app", className = "" }: { children?: React.ReactNode; className?: string }) {
  const { state, install } = useInstall();
  const [help, setHelp] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (help) box.current?.showModal();
  }, [help]);
  if (state === "installed") return null;
  const steps = state && state !== "ready" ? STEPS[state] : STEPS.computer;

  return (
    <>
      <button type="button" className={className} onClick={async () => !(await install()) && setHelp(true)}>
        {children}
      </button>
      {help &&
        createPortal(
          <dialog
            ref={box}
            onClose={() => setHelp(false)}
            onClick={(e) => e.target === box.current && box.current.close()}
            aria-labelledby="install-title"
            data-lenis-prevent
            className="install-sheet fixed inset-x-0 bottom-0 top-auto z-[200] m-0 w-full max-w-none rounded-t-[34px] bg-[#9c1a30] p-0 text-[#f6f0e8] backdrop:bg-[#10040a]/75 sm:inset-0 sm:m-auto sm:h-fit sm:max-w-[440px] sm:rounded-[34px]"
          >
            <div className="px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-7">
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/app-192.png" alt="" width={64} height={64} className="h-16 w-16 rounded-2xl" />
                <h2 id="install-title" className="font-display text-[28px] uppercase !leading-[0.95]">
                  Install <span className="text-[#f5b000]">Code Relay</span>
                </h2>
              </div>
              <ol className="mt-6 divide-y divide-[#f6f0e8]/20 border-y border-[#f6f0e8]/20">
                {steps.map((s) => (
                  <li key={s} className="py-4 text-[17px] font-semibold leading-snug">
                    {s}
                  </li>
                ))}
              </ol>
              <button type="button" onClick={() => box.current?.close()} className="mt-6 min-h-[56px] w-full rounded-full bg-[#f5b000] font-display text-[14px] uppercase text-[#1a0b10]">
                Got it
              </button>
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
