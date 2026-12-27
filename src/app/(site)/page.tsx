import { Metadata } from "next";
import { SITE_DESCRIPTION, eventLd, faqLd, pageMetadata } from "@/data/seo";
import JsonLd from "@/components/seo/JsonLd";
import RelayStory from "@/components/story/RelayStory";
import Manifesto from "@/components/home/Manifesto";
import FinaleApp from "@/components/home/FinaleApp";
import TracksShowcase from "@/components/world/blocks/TracksShowcase";
import PrizeFlip from "@/components/world/blocks/PrizeFlip";
import DomeGallery from "@/components/world/blocks/DomeGallery";
import ReviewStack from "@/components/world/blocks/ReviewStack";
import PartnerLogos from "@/components/world/blocks/PartnerLogos";
import SponsorWall from "@/components/world/blocks/SponsorWall";
import FaqBlock from "@/components/world/blocks/FaqBlock";
import FinalCTA from "@/components/world/blocks/FinalCTA";
import OrganisingCommittee from "@/components/world/blocks/OrganisingCommittee";

export const metadata: Metadata = pageMetadata({
  title: "Code Relay 5.0 | National Hackathon, IIT Bhubaneswar",
  description: SITE_DESCRIPTION,
  path: "/",
});

export default function Home() {
  return (
    <>
      <JsonLd data={[eventLd, faqLd]} />
      <RelayStory />
      <Manifesto />
      <TracksShowcase />
      <PrizeFlip />
      <FinaleApp />
      <DomeGallery />
      <ReviewStack />
      <PartnerLogos />
      <SponsorWall wall={false} />
      <FaqBlock />
      <OrganisingCommittee />
      <FinalCTA />
    </>
  );
}
