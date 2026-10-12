import { Link } from "react-router-dom";
import { MessageCircle, Layers, Send, Check } from "lucide-react";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";

const steps = [
  {
    icon: MessageCircle,
    title: "You Submit",
    body: "Send us your patient's STL/PLY scan files and clear aligner treatment goals.",
  },
  {
    icon: Layers,
    title: "We Design",
    body: "Our technicians craft your 3D model and clear aligner treatment animation.",
  },
  {
    icon: Send,
    title: "You Review",
    body: "Receive deliverables and walk your patient through their clear aligner treatment.",
  },
  {
    icon: Check,
    title: "Your Patient Approves",
    body: "When patients see their clear aligner results before starting, case acceptance soars.",
  },
];

const HowItWorksTeaser = () => (
  <section className="py-24 lg:py-32 bg-app-white">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <ScrollReveal className="text-center mb-16 max-w-3xl mx-auto">
        <SectionEyebrow text="The Process" />
        <h2 className="font-display text-h2 lg:text-[40px] text-charcoal mt-4 leading-tight">
          From Scan to Smile — Your Clear Aligner Process
        </h2>
      </ScrollReveal>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-6 relative">
        {/* Connecting line desktop */}
        <div className="hidden lg:block absolute top-8 left-[12%] right-[12%] border-t-2 border-dashed border-medium" />

        {steps.map((step, i) => {
          const Icon = step.icon;
          return (
            <ScrollReveal key={step.title} delay={i * 0.12} className="text-center relative">
              <div className="w-16 h-16 rounded-full bg-olive flex items-center justify-center mx-auto mb-5 relative z-10 ring-8 ring-white">
                <span className="font-display text-2xl text-white">{i + 1}</span>
              </div>
              <div className="w-12 h-12 rounded-xl bg-olive-light flex items-center justify-center mx-auto mb-4">
                <Icon size={22} className="text-olive-dark" strokeWidth={1.6} />
              </div>
              <h3 className="font-display text-h4 text-charcoal mb-2">{step.title}</h3>
              <p className="font-body text-slate text-sm leading-relaxed max-w-[220px] mx-auto">{step.body}</p>
            </ScrollReveal>
          );
        })}
      </div>

      <ScrollReveal delay={0.5} className="text-center mt-16">
        <Link to="/how-it-works" className="btn-secondary">
          See Full Process →
        </Link>
      </ScrollReveal>
    </div>
  </section>
);

export default HowItWorksTeaser;
