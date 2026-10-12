import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Hero from "@/components/sections/Hero";
import TrustStrip from "@/components/sections/TrustStrip";
import StatsBar from "@/components/sections/StatsBar";
import CaseGalleryTeaser from "@/components/sections/CaseGalleryTeaser";
import HowItWorksTeaser from "@/components/sections/HowItWorksTeaser";
import ServicesGrid from "@/components/sections/ServicesGrid";
import Testimonials from "@/components/sections/Testimonials";
import PortalTeaser from "@/components/sections/PortalTeaser";
import OwnerSection from "@/components/sections/OwnerSection";
import ScrollReveal from "@/components/ui/ScrollReveal";
import CTABanner from "@/components/sections/CTABanner";

const Index = () => (
  <div className="min-h-screen bg-app-white">
    <Navbar />
    <main id="main-content">
    <Hero />
    <TrustStrip />
    <StatsBar />
    <CaseGalleryTeaser />
    <HowItWorksTeaser />
    <ServicesGrid />
    <Testimonials />
    <PortalTeaser />
    <section className="py-20 lg:py-24 bg-sage" aria-labelledby="owner-heading">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <OwnerSection title="Meet the Developer" />
        </ScrollReveal>
      </div>
    </section>
    <CTABanner />
    </main>
    <Footer />
  </div>
);

export default Index;
