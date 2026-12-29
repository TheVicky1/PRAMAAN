import { AgniparikshaSection } from "@/components/marketing/AgniparikshaSection";
import { FaqFooter } from "@/components/marketing/FaqFooter";
import { Hero } from "@/components/marketing/Hero";
import { LanguageShowcase } from "@/components/marketing/LanguageShowcase";
import { NameBreaks } from "@/components/marketing/NameBreaks";
import { OrganiserSection } from "@/components/marketing/OrganiserSection";
import { SafetySection } from "@/components/marketing/SafetySection";
import { SarvamSection } from "@/components/marketing/SarvamSection";
import { SharePost } from "@/components/marketing/SharePost";

export default function HomePage() {
  return (
    <>
      <main>
        <Hero />
        <SharePost />
        <LanguageShowcase />
        <OrganiserSection />
        <NameBreaks />
        <AgniparikshaSection />
        <SarvamSection />
        <SafetySection />
      </main>
      <FaqFooter />
    </>
  );
}
