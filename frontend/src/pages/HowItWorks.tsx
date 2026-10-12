import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import { MessageCircle, Upload, Search, Box, ShieldCheck, Package } from "lucide-react";

const steps = [
  {
    icon: MessageCircle,
    title: "Contact Us",
    body: "You reach out via email or WhatsApp. Tell us about the case. We respond within 2 hours with a submission checklist.",
    badge: "AVAILABLE NOW",
  },
  {
    icon: Upload,
    title: "Send Your Files",
    body: "Share your STL/PLY scan files or ship physical impressions. Include patient notes: arch type, corrections needed, urgency.",
    tags: ["STL", "PLY", "OBJ", "Physical"],
  },
  {
    icon: Search,
    title: "Case Review & Confirmation",
    body: "Our team reviews your files for completeness and quality. You receive a confirmation + estimated delivery time within 1hr.",
  },
  {
    icon: Box,
    title: "3D Modeling & Animation",
    body: "Our technicians build your precision 3D models. Treatment animation video is rendered showing full tooth movement timeline.",
    timeline: "8 hours",
  },
  {
    icon: ShieldCheck,
    title: "Quality Check",
    body: "Every model goes through a 12-point internal quality review. Accuracy verified, animation reviewed, files packaged.",
  },
  {
    icon: Package,
    title: "Delivery",
    body: "All deliverables sent to your email / cloud storage. Includes: 3D model files, render images, animation video, case report.",
    note: "Soon: view and share directly from your portal dashboard",
  },
];

const HowItWorks = () => (
  <div className="min-h-screen bg-app-white">
    <Navbar />
    <main id="main-content">
    <section className="pt-32 pb-20 bg-grad-hero">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <SectionEyebrow text="The Process" />
          <h1 className="font-display text-h1 lg:text-hero text-charcoal mt-5 leading-[1.05]">
            From Scan to Delivered Model — Six Precise Steps
          </h1>
        </ScrollReveal>
      </div>
    </section>

    <section className="py-20 lg:py-24 bg-app-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        {/* Vertical line */}
        <div className="absolute left-8 top-2 bottom-2 w-[2px] bg-medium" />

        {steps.map((step, i) => {
          const Icon = step.icon;
          return (
            <ScrollReveal key={step.title} delay={i * 0.08}>
              <div className="relative flex gap-6 mb-12 last:mb-0">
                <div className="flex-shrink-0 relative z-10 w-16 h-16 rounded-full bg-olive flex items-center justify-center ring-8 ring-white">
                  <span className="font-display text-white text-2xl">{i + 1}</span>
                </div>
                <div className="flex-1 pt-1">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-lg bg-olive-light flex items-center justify-center">
                      <Icon size={18} className="text-olive-dark" strokeWidth={1.6} />
                    </div>
                    <h3 className="font-display text-h4 text-charcoal">{step.title}</h3>
                  </div>
                  <p className="font-body text-body text-slate mb-4 leading-relaxed">{step.body}</p>
                  {step.badge && (
                    <span className="inline-block text-xs font-bold px-3 py-1.5 rounded-full bg-[var(--color-success)]/15 text-[var(--color-success)] uppercase tracking-wider">{step.badge}</span>
                  )}
                  {step.tags && (
                    <div className="flex flex-wrap gap-2">
                      {step.tags.map(t => (
                        <span key={t} className="font-body text-xs font-semibold px-3 py-1.5 rounded-full bg-olive-light text-olive-dark">{t}</span>
                      ))}
                    </div>
                  )}
                  {step.timeline && (
                    <span className="inline-block font-body text-sm text-olive font-bold mt-1">{step.timeline}</span>
                  )}
                  {step.note && (
                    <p className="font-body text-sm text-muted-soft italic mt-2">{step.note}</p>
                  )}
                </div>
              </div>
            </ScrollReveal>
          );
        })}
      </div>
    </section>
    </main>
    <Footer />
  </div>
);

export default HowItWorks;
