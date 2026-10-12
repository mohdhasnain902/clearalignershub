import ScrollReveal from "@/components/ui/ScrollReveal";
import StatCounter from "@/components/ui/StatCounter";

const certifications = ["FDA", "CE Mark", "ISO 13485", "DRAP", "HIPAA", "GDPR"];

const TrustStrip = () => (
  <section className="py-16 lg:py-20 bg-sage border-y border-light">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <ScrollReveal>
        <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-4 mb-12 opacity-70">
          {certifications.map((c) => (
            <span key={c} className="font-body text-sm font-semibold text-slate uppercase tracking-wider">
              {c}
            </span>
          ))}
        </div>
      </ScrollReveal>

      <ScrollReveal>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-0 lg:divide-x lg:divide-[var(--border-light)]">
          <div className="lg:px-8"><StatCounter end={150} suffix="+" label="Partner Orthodontists Using Our Clear Aligner Models" /></div>
          <div className="lg:px-8"><StatCounter end={7800} suffix="+" label="Clear Aligner Cases Completed Worldwide" /></div>
          <div className="lg:px-8"><StatCounter end={20} suffix="+" label="Countries Delivering Clear Aligner Solutions" /></div>
          <div className="lg:px-8"><StatCounter end={8} suffix="hrs" label="Average Clear Aligner Case Turnaround" /></div>
        </div>
      </ScrollReveal>
    </div>
  </section>
);

export default TrustStrip;
