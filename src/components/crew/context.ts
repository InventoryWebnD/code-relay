"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, type ApiError } from "@/components/dash/store";

export const CrewContext = createContext<{ admin: boolean; say: (text: string, bad?: boolean) => void; refresh: () => Promise<void> } | null>(null);
export function useCrew() {
  const c = useContext(CrewContext);
  if (!c) throw new Error("useCrew outside the crew desk");
  return c;
}

/** Loads a list and gives back a reload. */
export function useLoad<T>(path: string) {
  const { say } = useCrew();
  const [data, setData] = useState<T | null>(null);
  const reload = useCallback(async () => {
    try {
      setData(await api<T>(path));
    } catch (e) {
      say((e as ApiError).message, true);
    }
  }, [path, say]);
  useEffect(() => {
    const id = window.setTimeout(reload, 0);
    return () => window.clearTimeout(id);
  }, [reload]);
  return { data, reload };
}
