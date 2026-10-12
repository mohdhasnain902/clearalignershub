import { Link } from "react-router-dom";
import ScrollReveal from "@/components/ui/ScrollReveal";
import { Check } from "lucide-react";
import heroWoman from "@/assets/hero-woman.png";

const Hero = () => (
  <section className="hero-visual-bg relative overflow-hidden pt-24 pb-56 sm:pt-28 sm:pb-24 lg:pt-36 lg:pb-28 min-h-[46rem] sm:min-h-[42rem] lg:min-h-[90vh]">
    <img
      src={heroWoman}
      alt="Hero background: smiling woman with clear aligners"
      className="hero-woman-image"
      loading="eager"
      fetchPriority="high"
    />
    <div className="hero-text-scrim" aria-hidden="true" />

    <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid lg:grid-cols-12 gap-12 items-center">
        {/* LEFT — text content sits over the faded background image */}
        <div className="lg:col-span-7">
          <ScrollReveal>
            <span className="font-body text-xs tracking-[0.18em] uppercase text-[var(--olive-muted)] font-semibold">
              Your Clear Aligner Partner
            </span>
          </ScrollReveal>

          <ScrollReveal delay={0.1}>
            <h1 className="font-display text-5xl sm:text-6xl lg:text-[72px] leading-[1.05] text-charcoal mt-5 mb-6">
              Together as Partners,<br />
              <span className="text-olive">We Create Smiles</span>
            </h1>
          </ScrollReveal>

          <ScrollReveal delay={0.2}>
            <p className="font-body text-lead text-slate max-w-[560px] mb-10">
              Clear Aligners Hub is your committed partner in delivering life-changing
              smile transformations. We provide precision 3D models and treatment
              animations for clear aligners — so your patients see their future smile
              before treatment even begins.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={0.3}>
            <div className="flex flex-wrap gap-4 mb-10">
              <Link to="/submit-case" className="btn-primary">
                Start Your Clear Aligner Case →
              </Link>
              <Link to="/how-it-works" className="btn-secondary">
                See How It Works
              </Link>
            </div>
          </ScrollReveal>

          <ScrollReveal delay={0.4}>
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate">
              {["Clear Aligner Specialists", "8-Hour Turnaround", "Trusted in 20+ Countries"].map((t) => (
                <div key={t} className="flex items-center gap-2">
                  <Check size={16} className="text-olive" strokeWidth={2.5} />
                  <span>{t}</span>
                </div>
              ))}
            </div>
          </ScrollReveal>
        </div>

        {/* RIGHT column reserved for the background image on desktop */}
        <div className="hidden lg:block lg:col-span-5" aria-hidden="true" />
      </div>
    </div>
  </section>
);

export default Hero;
