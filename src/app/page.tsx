import { FaqFooter } from "@/components/marketing/FaqFooter";
import { Hero } from "@/components/marketing/Hero";
import { LanguageShowcase } from "@/components/marketing/LanguageShowcase";
import { SafetySection } from "@/components/marketing/SafetySection";

export default function HomePage() {
  return (
    <>
      <main>
        <Hero />
        <LanguageShowcase />
        <SafetySection />
      </main>
      <FaqFooter />
    </>
  );
}
