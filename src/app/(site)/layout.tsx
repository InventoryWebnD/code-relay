import { RegisterModalProvider } from "@/context/RegisterModalContext";
import Navbar from "@/components/shared/Navbar";
import Footer from "@/components/shared/Footer";
import SmoothScroll from "@/components/world/SmoothScroll";
import IntroLoader from "@/components/world/IntroLoader";
import RouteCurtain from "@/components/world/RouteCurtain";
import Cursor from "@/components/world/Cursor";
import ClickSpark from "@/components/world/ClickSpark";

/** The public website: navbar, footer, smooth scroll and the page curtain. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <RegisterModalProvider>
      <SmoothScroll>
        <IntroLoader />
        <RouteCurtain />
        <Cursor />
        <ClickSpark />
        <Navbar />
        <main className="relative z-10 flex-1 w-full">{children}</main>
        <div className="relative z-10">
          <Footer />
        </div>
      </SmoothScroll>
    </RegisterModalProvider>
  );
}
