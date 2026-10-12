import { Star, Quote } from "lucide-react";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import womanTestimonial from "@/assets/woman-testimonials.jpeg";

const testimonials = [
  {
    quote: "The 3D models I receive for my clear aligner cases are indistinguishable from what a full in-house lab would produce. My clear aligner case acceptance rate has never been higher.",
    name: "Dr. Ahmed K.",
    title: "Orthodontist · Dubai, UAE",
    initials: "AK",
  },
  {
    quote: "The clear aligner treatment animation is what changed everything for our practice. Patients see their clear aligner results before we start — they commit instantly.",
    name: "Dr. Sarah M.",
    title: "Principal Dentist · London, UK",
    initials: "SM",
  },
  {
    quote: "8-hour turnaround on every clear aligner case. I've submitted over 200 cases and the accuracy has never once been in question.",
    name: "Dr. Raj P.",
    title: "Orthodontist · Mumbai, India",
    initials: "RP",
  },
];

const Testimonials = () => (
  <section className="py-24 lg:py-32 bg-sage">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-center mb-16">
        <ScrollReveal className="lg:col-span-7 lg:order-1">
          <SectionEyebrow text="What Doctors Say" />
          <h2 className="font-display text-h2 lg:text-[40px] text-charcoal mt-4 mb-5 leading-tight">
            Trusted by Clear Aligner Professionals Worldwide
          </h2>
          <p className="font-body text-body text-slate leading-relaxed">
            Real feedback from orthodontists who use Clear Aligners Hub to deliver
            confident, predictable smile transformations to their patients every day.
          </p>
        </ScrollReveal>
        <ScrollReveal delay={0.1} className="lg:col-span-5 lg:order-2">
          <div className="relative rounded-3xl overflow-hidden aspect-[4/5] shadow-[0_20px_50px_rgba(44,51,41,0.15)]">
            <img
              src={womanTestimonial}
              alt="Happy patient smiling with her clear aligner"
              className="absolute inset-0 w-full h-full object-cover"
              loading="lazy"
            />
          </div>
        </ScrollReveal>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {testimonials.map((t, i) => (
          <ScrollReveal key={t.name} delay={i * 0.1}>
            <div className="card-soft p-8 h-full flex flex-col">
              <div className="flex gap-1 mb-5">
                {[...Array(5)].map((_, j) => (
                  <Star key={j} size={16} className="text-[var(--accent-warm)] fill-[var(--accent-warm)]" />
                ))}
              </div>
              <Quote size={32} className="text-olive opacity-30 mb-3" />
              <p className="font-body text-charcoal italic leading-relaxed mb-6 flex-1">
                "{t.quote}"
              </p>
              <div className="w-10 h-[2px] bg-olive mb-5" />
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-olive-light flex items-center justify-center flex-shrink-0">
                  <span className="font-display text-olive-dark">{t.initials}</span>
                </div>
                <div>
                  <div className="font-body font-semibold text-charcoal">{t.name}</div>
                  <div className="font-body text-sm text-slate">{t.title}</div>
                </div>
              </div>
            </div>
          </ScrollReveal>
        ))}
      </div>
    </div>
  </section>
);

export default Testimonials;
