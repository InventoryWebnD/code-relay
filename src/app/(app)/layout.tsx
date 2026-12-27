import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Code Relay", statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: "#F6F0E8", viewportFit: "cover" };

/** Dashboard, sign-in and crew desk: no website chrome, no cursor effects. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <div className="dash min-h-dvh flex-1">{children}</div>;
}
