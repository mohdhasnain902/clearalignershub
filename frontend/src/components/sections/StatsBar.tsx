import { Link } from "react-router-dom";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import { Check } from "lucide-react";
import dentistAligner from "@/assets/dentist-aligner.jpg";

// "For Doctors" focused section
const StatsBar = () => (
  <section className="py-24 lg:py-32 bg-app-white">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid lg:grid-cols-2 gap-16 items-center">
        <ScrollReveal>
          <SectionEyebrow text="For Dentists & Orthodontists" />
          <h2 className="font-display text-h2 lg:text-[40px] text-charcoal mt-4 mb-6 leading-tight">
            Empower Your Practice With Precision Clear Aligner Planning
          </h2>
          <p className="font-body text-body text-slate mb-5 leading-relaxed">
            Join a growing network of orthodontists and dentists who trust Clear Aligners Hub
            to power their clear aligner treatments. We don't just deliver files — we deliver
            confidence. Every 3D model and treatment animation is crafted to help you present
            clear aligner solutions with clarity, precision, and trust.
          </p>
          <p className="font-body text-body text-slate mb-8 leading-relaxed">
            Whether you're treating mild crowding or complex malocclusions, our clear aligner
            case planning gives you complete control and your patients complete peace of mind.
          </p>
          <ul className="space-y-4 mb-10">
            {[
              "Clear Aligner Case Planning — From STL/PLY scans to finished 3D models",
              "Treatment Animation Videos — Show patients their clear aligner journey step-by-step",
              "Per-Case Pricing — No subscriptions, no lock-ins, pay per clear aligner case",
              "8-Hour Turnaround — Fast, reliable clear aligner modeling and delivery",
              "Global Delivery — Serving clear aligner dentists across 20+ countries",
            ].map((f) => (
              <li key={f} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-olive-light flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Check size={14} className="text-olive-dark" strokeWidth={3} />
                </span>
                <span className="font-body text-slate">{f}</span>
              </li>
            ))}
          </ul>
          <Link to="/partner-with-us" className="btn-primary">
            Partner With Us →
          </Link>
        </ScrollReveal>

        <ScrollReveal delay={0.2}>
          <div className="relative">
            <div className="rounded-2xl overflow-hidden border border-light shadow-[0_20px_60px_rgba(44,51,41,0.12)] aspect-[4/3]">
              <img
                src={dentistAligner}
                alt="Dentist examining a clear aligner in a modern clinic"
                className="w-full h-full object-cover"
                loading="lazy"
                width={1280}
                height={896}
              />
            </div>
          </div>
        </ScrollReveal>
      </div>
    </div>
  </section>
);

export default StatsBar;
