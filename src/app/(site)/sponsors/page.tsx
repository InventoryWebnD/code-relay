import { Metadata } from "next";
import { breadcrumbLd, pageMetadata } from "@/data/seo";
import JsonLd from "@/components/seo/JsonLd";
import {
  ContactDesk,
  FoodBlock,
  PartnerOptions,
  ReachBlock,
  SponsorsHero,
  TierStack,
  WhySponsor,
} from "@/components/sponsors/SponsorBlocks";
import PartnerLogos from "@/components/world/blocks/PartnerLogos";

export const metadata: Metadata = pageMetadata({
  title: "Sponsors & Partners | Code Relay 5.0, IIT Bhubaneswar",
  description: "Code Relay 5.0 is powered by TrueFoundry, with CSM Technologies and Soulverse. See how to partner with IIT Bhubaneswar's student hackathon.",
  path: "/sponsors",
});

export default function SponsorsPage() {
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Sponsors", path: "/sponsors" }])} />
      <SponsorsHero />
      <PartnerLogos id="current-partners" />
      <ReachBlock />
      <TierStack />
      <PartnerOptions />
      <FoodBlock />
      <WhySponsor />
      <ContactDesk />
    </>
  );
}
