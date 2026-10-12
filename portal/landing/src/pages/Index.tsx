import Navigation from '@/components/Navigation';
import HeroSection from '@/components/HeroSection';
import ServicesSection from '@/components/ServicesSection';
import ProcessSection from '@/components/ProcessSection';
import ViewerTeaser from '@/components/ViewerTeaser';
import ContactSection from '@/components/ContactSection';
import Footer from '@/components/Footer';
import CustomCursor from '@/components/CustomCursor';

export default function Index() {
  return (
    <div className="min-h-screen bg-background">
      <CustomCursor />
      <Navigation />
      <HeroSection />
      <ServicesSection />
      <ProcessSection />
      <ViewerTeaser />
      <ContactSection />
      <Footer />
    </div>
  );
}
