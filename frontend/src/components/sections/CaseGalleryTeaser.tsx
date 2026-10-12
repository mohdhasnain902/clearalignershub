import { Link } from "react-router-dom";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import { Sparkles } from "lucide-react";

// "For Patients" section — warm pathway
const CaseGalleryTeaser = () => (
  <section className="py-24 lg:py-32 bg-cream">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid lg:grid-cols-2 gap-16 items-center">
        <ScrollReveal>
          <div className="relative rounded-2xl overflow-hidden bg-white border border-light shadow-[0_20px_60px_rgba(44,51,41,0.08)] aspect-[4/3]">
            <div className="h-full w-full bg-gradient-to-br from-[var(--bg-sage)] via-white to-[var(--bg-olive-light)] flex items-center justify-center p-10">
              <div className="grid grid-cols-2 gap-6 w-full max-w-md">
                <div className="space-y-2">
                  <div className="aspect-square rounded-xl bg-white border border-light shadow-sm flex items-center justify-center">
                    <svg viewBox="0 0 60 70" className="w-12">
                      <path d="M30 5 C16 5 8 18 8 32 C8 50 16 64 30 68 C44 64 52 50 52 32 C52 18 44 5 30 5Z" fill="#F0F4F1" stroke="#8B9B6E" strokeWidth="1.5" />
                    </svg>
                  </div>
                  <div className="text-center text-xs text-slate font-semibold uppercase tracking-wide">Before</div>
                </div>
                <div className="space-y-2">
                  <div className="aspect-square rounded-xl bg-olive-light border border-olive shadow-md flex items-center justify-center">
                    <svg viewBox="0 0 60 70" className="w-12">
                      <path d="M30 5 C16 5 8 18 8 32 C8 50 16 64 30 68 C44 64 52 50 52 32 C52 18 44 5 30 5Z" fill="#FFFFFF" stroke="#4A5A2A" strokeWidth="1.8" />
                    </svg>
                  </div>
                  <div className="text-center text-xs text-olive-dark font-semibold uppercase tracking-wide">After</div>
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.2}>
          <SectionEyebrow text="For Patients" />
          <h2 className="font-display text-h2 lg:text-[40px] text-charcoal mt-4 mb-6 leading-tight">
            Considering Clear Aligners? See Your New Smile Before You Start
          </h2>
          <p className="font-body text-body text-slate mb-5 leading-relaxed">
            Clear aligners are transforming smiles around the world — and now you can see
            your results before treatment begins. Ask your dentist or orthodontist about
            Clear Aligners Hub. We create precise 3D models and treatment animations that
            show exactly how your teeth will move during your clear aligner journey.
          </p>
          <p className="font-body text-body text-slate mb-8 leading-relaxed">
            From your first clear aligner tray to your final result, you'll know exactly
            what to expect. No surprises. Just confidence.
          </p>
          <ol className="space-y-4 mb-10">
            {[
              "Your Doctor Takes a Scan — A quick digital impression of your teeth",
              "We Create Your Clear Aligner Preview — A precision 3D model showing your transformation",
              "You See Your Future Smile — Approve your clear aligner treatment with confidence",
            ].map((step, i) => (
              <li key={step} className="flex items-start gap-4">
                <span className="w-8 h-8 rounded-full bg-olive text-white font-display flex items-center justify-center flex-shrink-0">
                  {i + 1}
                </span>
                <span className="font-body text-slate pt-1">{step}</span>
              </li>
            ))}
          </ol>
          <Link to="/clear-aligners" className="btn-secondary">
            <Sparkles size={16} /> Learn About Clear Aligners →
          </Link>
        </ScrollReveal>
      </div>
    </div>
  </section>
);

export default CaseGalleryTeaser;
