import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Star, Quote } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import StatCounter from "@/components/ui/StatCounter";
import dentistAligner from "@/assets/dentist-aligner.jpg";

const features = [
  {
    title: "Precision Clear Aligner Modeling",
    body: "Our clear aligner 3D models are crafted with ±0.05mm accuracy, ensuring your treatment plans are built on reliable data.",
  },
  {
    title: "Treatment Animation Videos",
    body: "Every clear aligner case includes a step-by-step animation showing tooth movement from start to finish — a powerful case acceptance tool.",
  },
  {
    title: "Complete Clinical Control",
    body: "You maintain full control over your clear aligner treatment planning. We provide the precision tools; you make the clinical decisions.",
  },
  {
    title: "Fast, Reliable Turnaround",
      body: "Clear aligner cases delivered in as little as 8 hours. No more waiting weeks for lab work.",
  },
  {
    title: "HIPAA-Compliant & Secure",
    body: "Patient data is handled with the highest security standards. GDPR, HIPAA, and DRAP-aware processes.",
  },
];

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

const PartnerWithUs = () => {
  const [sent, setSent] = useState(false);

  useEffect(() => {
    document.title = "Partner With Us | Clear Aligner Lab for Dentists & Orthodontists";
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", "Partner with Clear Aligners Hub. Precision 3D models and clear aligner treatment animations for dentists and orthodontists worldwide. Per-case pricing, 8-hour turnaround.");
  }, []);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <div className="min-h-screen bg-app-white">
      <Navbar />
    <main id="main-content">

      {/* HERO */}
      <section className="bg-grad-hero pt-32 pb-20 lg:pt-40 lg:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <ScrollReveal>
              <SectionEyebrow text="For Dentists & Orthodontists" />
              <h1 className="font-display text-5xl sm:text-6xl lg:text-[56px] leading-[1.1] text-charcoal mt-5 mb-6">
                Empower Your Practice With the Leader in Clear Aligner 3D Planning
              </h1>
              <p className="font-body text-lead text-slate max-w-xl">
                Join a network of 150+ certified dentists and orthodontists. Scale your
                clear aligner practice, simplify your workflow, and deliver world-class
                smiles with precision 3D models from Clear Aligners Hub.
              </p>
            </ScrollReveal>
            <ScrollReveal delay={0.15}>
              <div className="rounded-2xl overflow-hidden shadow-[0_20px_60px_rgba(44,51,41,0.15)] aspect-[4/3]">
                <img
                  src={dentistAligner}
                  alt="Dentist holding a clear aligner in a modern clinic"
                  className="w-full h-full object-cover"
                  loading="eager"
                  width={1280}
                  height={896}
                />
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="py-16 lg:py-20 bg-sage border-y border-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-0 lg:divide-x lg:divide-[var(--border-light)]">
            <div className="lg:px-8"><StatCounter end={150} suffix="+" label="Partner Dentists & Orthodontists" /></div>
            <div className="lg:px-8"><StatCounter end={7800} suffix="+" label="Patient Cases Completed" /></div>
            <div className="lg:px-8"><StatCounter end={20} suffix="+" label="Countries Using Our Clear Aligner Solutions" /></div>
            <div className="lg:px-8"><StatCounter end={8} suffix="hrs" label="Average Clear Aligner Case Turnaround" /></div>
          </div>
        </div>
      </section>

      {/* WHY PARTNER */}
      <section className="py-24 lg:py-32 bg-app-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="text-center mb-14 max-w-3xl mx-auto">
            <SectionEyebrow text="Why Partner With Us" />
            <h2 className="font-display text-h2 lg:text-[40px] text-charcoal mt-4 leading-tight">
              Why Partner With Clear Aligners Hub
            </h2>
          </ScrollReveal>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f, i) => (
              <ScrollReveal key={f.title} delay={i * 0.06}>
                <div className="card-soft p-7 h-full">
                  <div className="w-10 h-10 rounded-lg bg-olive-light flex items-center justify-center mb-4">
                    <Check size={18} className="text-olive-dark" strokeWidth={2.5} />
                  </div>
                  <h3 className="font-display text-h4 text-charcoal mb-3">{f.title}</h3>
                  <p className="font-body text-slate leading-relaxed">{f.body}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="py-24 lg:py-32 bg-sage">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="text-center mb-14">
            <h2 className="font-display text-h2 lg:text-[40px] text-charcoal leading-tight">
              Trusted by Clear Aligner Professionals Worldwide
            </h2>
          </ScrollReveal>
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
                  <p className="font-body text-charcoal italic leading-relaxed mb-6 flex-1">"{t.quote}"</p>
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

      {/* PARTNER FORM */}
      <section className="py-24 lg:py-32 bg-app-white">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="text-center mb-10">
            <h2 className="font-display text-h3 lg:text-[34px] text-charcoal mb-3 leading-tight">
              Ready to Scale Your Clear Aligner Practice?
            </h2>
            <p className="font-body text-body text-slate">
              Fill out the details and our team will get in touch with you as soon as possible.
            </p>
          </ScrollReveal>

          {sent ? (
            <ScrollReveal>
              <div className="card-soft p-10 text-center">
                <div className="w-16 h-16 rounded-full bg-olive-light flex items-center justify-center mx-auto mb-5">
                  <Check size={28} className="text-olive-dark" strokeWidth={3} />
                </div>
                <h3 className="font-display text-h4 text-charcoal mb-3">Thank You!</h3>
                <p className="font-body text-slate">
                  We've received your partner request. Our team will reach out within 2 hours.
                </p>
              </div>
            </ScrollReveal>
          ) : (
            <ScrollReveal>
              <form onSubmit={onSubmit} className="card-soft p-8 space-y-5">
                {[
                  { name: "name", label: "Full Name", type: "text" },
                  { name: "email", label: "Email", type: "email" },
                  { name: "clinic", label: "Clinic Name", type: "text" },
                  { name: "country", label: "Country", type: "text" },
                  { name: "phone", label: "Phone", type: "tel" },
                ].map((f) => (
                  <div key={f.name}>
                    <label className="block font-body text-sm text-charcoal font-medium mb-2">{f.label} *</label>
                    <input
                      type={f.type}
                      required
                      className="w-full px-4 py-3 rounded-lg bg-white border border-light text-charcoal font-body focus:outline-none focus:border-olive transition-colors"
                    />
                  </div>
                ))}
                <div>
                  <label className="block font-body text-sm text-charcoal font-medium mb-2">Message</label>
                  <textarea
                    rows={4}
                    className="w-full px-4 py-3 rounded-lg bg-white border border-light text-charcoal font-body focus:outline-none focus:border-olive transition-colors resize-none"
                  />
                </div>
                <button type="submit" className="btn-primary w-full justify-center">
                  Partner With Us →
                </button>
              </form>
            </ScrollReveal>
          )}
        </div>
      </section>

      </main>

      <Footer />
    </div>
  );
};

export default PartnerWithUs;
