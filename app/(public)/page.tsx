import Header from "@/components/layout/Header";
import Hero from "@/components/layout/Hero";
import AiNotice from "@/components/layout/AiNotice";
import HowItWorks from "@/components/layout/HowItWorks";
import ActionPlanSample from "@/components/layout/ActionPlanSample";
import PrivacyFacts from "@/components/layout/PrivacyFacts";
import EducationTopics from "@/components/layout/EducationTopics";
import SafetyNotice from "@/components/layout/SafetyNotice";
import FinalCta from "@/components/layout/FinalCta";
import Footer from "@/components/layout/Footer";

/**
 * Public landing page.
 *
 * Static by design: no session, cookie, storage, analytics, or third-party
 * script runs here. Every CTA navigates to a page that owns its own consent
 * flow (/consultation) or static content (/education, /privacy).
 */
export default function LandingPage() {
  return (
    <>
      <Header />
      <main id="main-content" className="flex-1">
        <Hero />
        <AiNotice />
        <HowItWorks />
        <ActionPlanSample />
        <PrivacyFacts />
        <EducationTopics />
        <SafetyNotice />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
