"use client";

import { useSyncExternalStore } from "react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
const w = () => window as unknown as { __install?: PromptEvent | null; __installed?: boolean };

/** ready: one tap installs it. The others need a few taps in the browser's own menu. */
export type InstallWay = "ready" | "installed" | "iphone" | "inapp" | "android" | "computer";

function way(): InstallWay {
  if (w().__installed || matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return "installed";
  if (w().__install) return "ready";
  const ua = navigator.userAgent;
  if (/Instagram|FBAN|FBAV|LinkedInApp|Snapchat|Line\//.test(ua)) return "inapp";
  // iPads call themselves Macs
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iphone";
  return /Android/.test(ua) ? "android" : "computer";
}
const listen = (f: () => void) => {
  window.addEventListener("cr5-install", f);
  return () => window.removeEventListener("cr5-install", f);
};

export function useInstall() {
  const state = useSyncExternalStore<InstallWay | null>(listen, way, () => null);
  /** true when the browser took it from here */
  const install = async () => {
    const e = w().__install;
    if (!e) return false;
    await e.prompt();
    await e.userChoice;
    // a prompt works once; the browser sends a new one if they said no
    w().__install = null;
    window.dispatchEvent(new Event("cr5-install"));
    return true;
  };
  return { state, install };
}
