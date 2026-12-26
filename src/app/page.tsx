import AgniTeaser from "@/components/marketing/AgniTeaser";
import EngineSection from "@/components/marketing/EngineSection";
import { anekLatin } from "@/components/marketing/fonts";
import HeroWalkthrough from "@/components/marketing/HeroWalkthrough";
import Navbar from "@/components/marketing/Navbar";
import StorySection from "@/components/marketing/StorySection";
import "@/components/marketing/marketing.css";

// Section order follows docs/archive/DESIGN.md. Sections from issue #15
// (language showcase, safety, FAQ and footer) are imported into the marked
// slots; this file is the only place the page is assembled.
export default function HomePage() {
  return (
    <div className={`pm ${anekLatin.variable}`}>
      <Navbar />
      <main>
        <HeroWalkthrough />
        <StorySection />
        <EngineSection />
        {/* Slot: <LanguageShowcase /> from #15 */}
        {/* Slot: <SafetySection /> from #15, with id="safety". Add the "Safety"
            link back to LINKS in Navbar.tsx in the same change. */}
        <AgniTeaser />
        {/* Slot: <FaqFooter /> from #15 */}
      </main>
    </div>
  );
}
