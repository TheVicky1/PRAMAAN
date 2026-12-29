import { FaqFooter } from "@/components/marketing/FaqFooter";
import { Hero } from "@/components/marketing/Hero";
import { LanguageShowcase } from "@/components/marketing/LanguageShowcase";
import { NameBreaks } from "@/components/marketing/NameBreaks";
import { SafetySection } from "@/components/marketing/SafetySection";
import { SarvamSection } from "@/components/marketing/SarvamSection";
import { SharePost } from "@/components/marketing/SharePost";

export default function HomePage() {
  return (
    <>
      <main>
        <Hero />
        <NameBreaks />
        <LanguageShowcase />
        <SarvamSection />
        <SharePost />
        <SafetySection />
      </main>
      <FaqFooter />
    </>
  );
}
