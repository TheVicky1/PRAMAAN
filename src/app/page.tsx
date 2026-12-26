import AgniTeaser from "@/components/marketing/AgniTeaser";
import EngineSection from "@/components/marketing/EngineSection";
import { FaqFooter } from "@/components/marketing/FaqFooter";
import { anekLatin } from "@/components/marketing/fonts";
import HeroWalkthrough from "@/components/marketing/HeroWalkthrough";
import { LanguageShowcase } from "@/components/marketing/LanguageShowcase";
import Navbar from "@/components/marketing/Navbar";
import { SafetySection } from "@/components/marketing/SafetySection";
import { SharePost } from "@/components/marketing/SharePost";
import StorySection from "@/components/marketing/StorySection";
import "@/components/marketing/marketing.css";

// Section order follows docs/archive/DESIGN.md. Sections from issue #15
// (language showcase, share post, safety, FAQ and footer) are imported into
// the marked slots; this file is the only place the page is assembled.
export default function HomePage() {
  return (
    <div className={`pm ${anekLatin.variable}`}>
      <Navbar />
      <main>
        <HeroWalkthrough />
        <StorySection />
        <EngineSection />
        <LanguageShowcase />
        <SharePost />
        <SafetySection />
        <AgniTeaser />
      </main>
      <FaqFooter />
    </div>
  );
}
