import { Link } from "react-router-dom";
import { Box, Play, SplitSquareHorizontal, ClipboardCheck, Globe } from "lucide-react";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";

const services = [
  {
    icon: Box,
    title: "3D Model Creation",
    body: "Precision 3D dental models built from your scans — the foundation of every successful clear aligner case.",
    tag: "8 hrs",
  },
  {
    icon: Play,
    title: "Clear Aligner Treatment Animation",
    body: "Step-by-step videos showing the complete clear aligner journey. Your patients watch their teeth transform before a single aligner is printed.",
    tag: "MP4 / WebM",
  },
  {
    icon: SplitSquareHorizontal,
    title: "Before & After Visualization",
    body: "Powerful side-by-side comparisons for clear aligner case acceptance. Show the current smile vs. the planned result.",
    tag: "PNG / PDF",
  },
  {
    icon: ClipboardCheck,
    title: "Case Planning Support",
    body: "Expert guidance on clear aligner staging, complexity assessment, and treatment feasibility.",
    tag: "Included",
  },
  {
    icon: Globe,
    title: "Patient Share Portal",
    body: "Soon, share a private link with your clear aligner patients so they can explore their 3D model at home.",
    tag: "Coming Q3 2026",
    comingSoon: true,
  },
];

const ServicesGrid = () => (
  <section className="py-24 lg:py-32 bg-sage">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <ScrollReveal className="text-center mb-16 max-w-3xl mx-auto">
        <SectionEyebrow text="What We Deliver" />
        <h2 className="font-display text-h2 lg:text-[40px] text-charcoal mt-4 mb-5 leading-tight">
          Everything You Need for Successful Clear Aligner Treatment
        </h2>
        <p className="font-body text-body text-slate">
          Every clear aligner case you submit returns as a precision-crafted deliverable
          your patients will trust immediately.
        </p>
      </ScrollReveal>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
        {services.map((s, i) => {
          const Icon = s.icon;
          return (
            <ScrollReveal key={s.title} delay={i * 0.08}>
              <div
                className={`card-soft p-8 h-full flex flex-col group relative overflow-hidden ${
                  s.comingSoon ? "border-2 border-[var(--accent-warm)]/40" : ""
                }`}
              >
                {/* top accent on hover */}
                <span className="absolute top-0 left-0 right-0 h-[3px] bg-olive scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300" />

                <div className="w-14 h-14 rounded-xl bg-olive-light flex items-center justify-center mb-5">
                  <Icon size={26} className="text-olive-dark" strokeWidth={1.6} />
                </div>
                <h3 className="font-display text-h4 text-charcoal mb-3">{s.title}</h3>
                <p className="font-body text-slate leading-relaxed mb-5 flex-1">{s.body}</p>
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-block text-xs font-semibold px-3 py-1.5 rounded-full ${
                      s.comingSoon
                        ? "bg-[var(--accent-warm)]/15 text-[var(--accent-warm-hover)]"
                        : "bg-olive-light text-olive-dark"
                    }`}
                  >
                    {s.tag}
                  </span>
                  {!s.comingSoon && (
                    <Link to="/services" className="font-body text-sm text-olive font-semibold hover:text-olive-dark">
                      Learn more →
                    </Link>
                  )}
                </div>
              </div>
            </ScrollReveal>
          );
        })}
      </div>
    </div>
  </section>
);

export default ServicesGrid;
