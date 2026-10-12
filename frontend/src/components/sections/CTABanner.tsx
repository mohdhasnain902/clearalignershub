import { Link } from "react-router-dom";
import ScrollReveal from "@/components/ui/ScrollReveal";
import ctaBg from "@/assets/woman-cta.jpeg";

const CTABanner = () => (
  <section
    className="py-20 lg:py-28 relative overflow-hidden bg-cover bg-center"
    style={{ backgroundImage: `url(${ctaBg})` }}
  >
    <div className="absolute inset-0 bg-gradient-to-r from-[rgba(74,90,42,0.92)] via-[rgba(74,90,42,0.78)] to-[rgba(74,90,42,0.55)]" aria-hidden="true" />
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
      <ScrollReveal>
        <h2 className="font-display text-h2 lg:text-[48px] text-white mb-5 leading-tight">
          Your Next Clear Aligner Case Deserves Perfect Precision.
        </h2>
        <p className="font-body text-body text-white/85 mb-10 max-w-xl mx-auto">
          Join 150+ orthodontists who trust Clear Aligners Hub to power their clear
          aligner treatments with flawless 3D models and treatment animations.
        </p>
        <Link to="/submit-case" className="btn-warm text-base">
          Submit Your First Case →
        </Link>
      </ScrollReveal>
    </div>
  </section>
);

export default CTABanner;
