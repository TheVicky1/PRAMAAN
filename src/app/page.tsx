import { FaqFooter } from "@/components/marketing/FaqFooter";
import { Hero } from "@/components/marketing/Hero";
import { LanguageShowcase } from "@/components/marketing/LanguageShowcase";
import { SafetySection } from "@/components/marketing/SafetySection";
import { SarvamSection } from "@/components/marketing/SarvamSection";
import { SharePost } from "@/components/marketing/SharePost";

export default function HomePage() {
  return (
    <>
      <main>
        <Hero />
        <LanguageShowcase />
        <SarvamSection />
        <SharePost />
        <SafetySection />
      </main>
      <FaqFooter />
    </>
  );
}
