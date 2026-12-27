const P: Record<string, React.ReactNode> = {
  pass: <><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="8.5" cy="11" r="2" /><path d="M5.8 16c.6-1.4 1.6-2 2.7-2s2.1.6 2.7 2M14 10h4M14 14h3" /></>,
  schedule: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  scan: <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16" />,
  map: <><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  more: <><circle cx="6" cy="6" r="1.8" /><circle cx="12" cy="6" r="1.8" /><circle cx="18" cy="6" r="1.8" /><circle cx="6" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="18" cy="12" r="1.8" /><circle cx="6" cy="18" r="1.8" /><circle cx="12" cy="18" r="1.8" /><circle cx="18" cy="18" r="1.8" /></>,
  bell: <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15l1.5-2ZM10 21h4" />,
  team: <><circle cx="9" cy="8" r="3" /><path d="M3.5 19c.5-3.5 2.7-5.2 5.5-5.2s5 1.7 5.5 5.2M15.5 5.3a3 3 0 0 1 0 5.4M17 14.2c2 .7 3.2 2.3 3.5 4.8" /></>,
  ask: <><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5v-7Z" /><path d="M10 8.5a2 2 0 1 1 2.7 1.9c-.5.2-.7.5-.7 1.1M12 13.3v.1" /></>,
  bed: <path d="M3 18v-12M3 14h18v4M21 14v-1.5A3.5 3.5 0 0 0 17.5 9H11v5M7 11.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />,
  phone: <path d="M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 6.2 2 2 0 0 1 6.5 4Z" />,
  help: <><circle cx="12" cy="12" r="8.5" /><path d="M9.7 9.5a2.4 2.4 0 1 1 3.3 2.3c-.7.3-1 .7-1 1.5M12 16.3v.1" /></>,
  bag: <><rect x="4" y="8" width="16" height="12" rx="3" /><path d="M9 8V6a3 3 0 0 1 6 0v2M4 13h16" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 3.5v2.5M12 18v2.5M3.5 12H6M18 12h2.5M6 6l1.8 1.8M16.2 16.2 18 18M18 6l-1.8 1.8M7.8 16.2 6 18" /></>,
  star: <path d="m12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8L7 19l1.1-5.5L4 9.7 9.6 9 12 4Z" />,
  copy: <><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path d="M15.5 8.5v-1A2.5 2.5 0 0 0 13 5H7a2.5 2.5 0 0 0-2.5 2.5v6A2.5 2.5 0 0 0 7 16h1.5" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  back: <path d="M14.5 5.5 8 12l6.5 6.5" />,
  next: <path d="M9.5 5.5 16 12l-6.5 6.5" />,
  search: <><circle cx="11" cy="11" r="6" /><path d="m15.5 15.5 4.5 4.5" /></>,
  locate: <><circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="1.8" fill="currentColor" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" /></>,
  in: <path d="M14 4h3.5A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5H14M4 12h10M10.5 8l4 4-4 4" />,
  out: <path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10M10 12h10M16.5 8l4 4-4 4" />,
  camera: <><path d="M4 9.5A2.5 2.5 0 0 1 6.5 7H8l1.5-2.5h5L16 7h1.5A2.5 2.5 0 0 1 20 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-7Z" /><circle cx="12" cy="13" r="3.2" /></>,
  walk: <><circle cx="13.5" cy="4.5" r="1.8" /><path d="m9 21 2.5-5.5L9.5 12l1-4 3-.5 2 3 3 1M10.5 8 7.5 9.5 6.5 13M13.5 14l2 2.5 1 4.5" /></>,
  straight: <path d="M12 20V5M6.5 10.5 12 5l5.5 5.5" />,
  left: <path d="M18 20v-6.5A3.5 3.5 0 0 0 14.5 10H5M9.5 5.5 5 10l4.5 4.5" />,
  right: <path d="M6 20v-6.5A3.5 3.5 0 0 1 9.5 10H19M14.5 5.5 19 10l-4.5 4.5" />,
  "slight-left": <path d="M15 20v-6L7 6M7 12V6h6" />,
  "slight-right": <path d="M9 20v-6l8-8M17 12V6h-6" />,
  swap: <path d="M8 4v15M8 4 4.5 7.5M8 4l3.5 3.5M16 20V5M16 20l3.5-3.5M16 20l-3.5-3.5" />,
  trash: <path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  rocket: <path d="M13 15 9 11c1.5-4.5 5-7 10-7 0 5-2.5 8.5-7 10ZM9 11l-3.5.5L4 14l3 .5M13 15l-.5 3.5L10 20l-.5-3M15 9v.1M5.5 17.5 4 20l2.5-1.5" />,
};
export type IconName = keyof typeof P;
export function Icon({ name, className = "h-6 w-6" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {P[name]}
    </svg>
  );
}
