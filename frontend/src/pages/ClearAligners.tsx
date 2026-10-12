import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronDown, Eye, Smile, Sparkles, ShieldCheck, Repeat } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import alignerProduct from "@/assets/aligner-product.jpg";
import dentistConsult from "@/assets/dentist-consult.jpg";

const benefits = [
  { icon: Eye, text: "Nearly invisible — no metal brackets or wires" },
  { icon: Repeat, text: "Removable — eat, brush, and floss normally" },
  { icon: Smile, text: "Comfortable — smooth edges, no irritation" },
  { icon: Sparkles, text: "Predictable — see your results before starting with 3D animation" },
  { icon: ShieldCheck, text: "Effective — treats crowding, spacing, overbite, underbite, and more" },
];

const faqs = [
  {
    q: "What are clear aligners and how do they work?",
    a: "Clear aligners are transparent, removable orthodontic devices that gradually straighten teeth. Using advanced 3D modeling, each clear aligner tray is custom-designed to apply gentle pressure, moving your teeth step-by-step into the desired position.",
  },
  {
    q: "How long does clear aligner treatment take?",
    a: "Clear aligner treatment typically ranges from 6 to 18 months depending on case complexity. Simple cases may take as little as 3-6 months, while more complex clear aligner cases can take 12-24 months.",
  },
  {
    q: "What file formats do you accept for clear aligner cases?",
    a: "We accept STL, PLY, and OBJ files from all major intraoral scanners including iTero, TRIOS, and Carestream. These are the standard file formats for clear aligner case planning.",
  },
  {
    q: "How fast can I get my clear aligner 3D models?",
    a: "Our standard turnaround for clear aligner 3D models and treatment animations is 8 hours. Urgent clear aligner cases can be expedited even further for an additional fee.",
  },
  {
    q: "Do you manufacture clear aligners?",
    a: "No — Clear Aligners Hub specializes in 3D modeling and treatment animation for clear aligners. We provide the precision digital files your lab or aligner manufacturer needs to produce the physical clear aligner trays.",
  },
];

const ClearAligners = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    document.title = "Clear Aligners | How They Work, Benefits & 3D Treatment Planning";
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", "Discover how clear aligners straighten your smile. Learn about clear aligner treatment, benefits, costs, and how 3D models help you preview your results.");

    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    });
    document.head.appendChild(ld);
    return () => {
      document.head.removeChild(ld);
    };
  }, []);

  return (
    <div className="min-h-screen bg-app-white">
      <Navbar />
    <main id="main-content">

      {/* HERO */}
      <section className="bg-grad-hero pt-32 pb-20 lg:pt-40 lg:pb-28">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <ScrollReveal>
            <SectionEyebrow text="For Patients" />
            <h1 className="font-display text-5xl sm:text-6xl lg:text-[60px] leading-[1.1] text-charcoal mt-5 mb-6">
              Clear Aligners: The Modern Way to Straighten Your Smile
            </h1>
            <p className="font-body text-lead text-slate max-w-2xl mx-auto">
              Discover how clear aligners are transforming smiles worldwide — and how
              your dentist uses precision 3D technology to plan your perfect result.
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* WHAT ARE CLEAR ALIGNERS */}
      <section className="py-24 lg:py-32 bg-app-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <ScrollReveal>
              <h2 className="font-display text-h2 lg:text-[40px] text-charcoal mb-6 leading-tight">
                What Are Clear Aligners?
              </h2>
              <p className="font-body text-body text-slate leading-relaxed">
              Clear aligners are transparent, removable orthodontic devices that gradually
              straighten teeth without the need for traditional metal braces. Made from
              medical-grade plastic, clear aligners are custom-fitted to your teeth and
              designed using advanced 3D modeling technology. Each set of clear aligners
              applies gentle, controlled force to move your teeth into their ideal
              position — tray by tray, week by week.
              </p>
            </ScrollReveal>
            <ScrollReveal delay={0.15}>
              <div className="rounded-2xl overflow-hidden shadow-[0_20px_60px_rgba(44,51,41,0.12)] aspect-[4/3]">
                <img
                  src={alignerProduct}
                  alt="Close-up of a transparent clear dental aligner"
                  className="w-full h-full object-cover"
                  loading="lazy"
                  width={1280}
                  height={896}
                />
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* HOW DO CLEAR ALIGNERS WORK */}
      <section className="py-24 lg:py-32 bg-sage">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="text-center mb-10">
            <h2 className="font-display text-h2 lg:text-[40px] text-charcoal leading-tight">
              How Do Clear Aligners Work?
            </h2>
          </ScrollReveal>
          <ScrollReveal delay={0.1} className="mb-14">
            <div className="rounded-2xl overflow-hidden shadow-[0_20px_60px_rgba(44,51,41,0.15)] aspect-[16/9] max-w-4xl mx-auto">
              <img
                src={dentistConsult}
                alt="Dentist showing 3D treatment plan to patient on a tablet"
                className="w-full h-full object-cover"
                loading="lazy"
                width={1280}
                height={896}
              />
            </div>
          </ScrollReveal>
          <div className="grid md:grid-cols-2 gap-6">
            {[
              { n: 1, t: "Digital Scan", d: "Your dentist takes a 3D scan of your teeth" },
              { n: 2, t: "Precision Planning", d: "A 3D model is created showing every step of your clear aligner treatment" },
              { n: 3, t: "Custom Manufacturing", d: "Each clear aligner tray is made specifically for your smile" },
              { n: 4, t: "Gradual Transformation", d: "You wear each set of clear aligners for 1-2 weeks, moving closer to your goal" },
            ].map((s, i) => (
              <ScrollReveal key={s.n} delay={i * 0.08}>
                <div className="card-soft p-7 flex gap-5">
                  <span className="w-12 h-12 rounded-full bg-olive text-white font-display text-xl flex items-center justify-center flex-shrink-0">
                    {s.n}
                  </span>
                  <div>
                    <h3 className="font-display text-h4 text-charcoal mb-2">{s.t}</h3>
                    <p className="font-body text-slate leading-relaxed">{s.d}</p>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* BENEFITS */}
      <section className="py-24 lg:py-32 bg-app-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="text-center mb-14 max-w-2xl mx-auto">
            <SectionEyebrow text="Why Clear Aligners" />
            <h2 className="font-display text-h2 lg:text-[40px] text-charcoal mt-4 leading-tight">
              Benefits of Clear Aligners
            </h2>
          </ScrollReveal>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {benefits.map((b, i) => {
              const Icon = b.icon;
              return (
                <ScrollReveal key={b.text} delay={i * 0.06}>
                  <div className="card-soft p-7 h-full">
                    <div className="w-12 h-12 rounded-xl bg-olive-light flex items-center justify-center mb-4">
                      <Icon size={22} className="text-olive-dark" strokeWidth={1.6} />
                    </div>
                    <p className="font-body text-charcoal leading-relaxed">{b.text}</p>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* OUR DIFFERENCE */}
      <section className="py-24 lg:py-32 bg-cream">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <ScrollReveal>
            <SectionEyebrow text="The Clear Aligners Hub Difference" />
            <h2 className="font-display text-h2 lg:text-[40px] text-charcoal mt-4 mb-6 leading-tight">
              See Your Clear Aligner Results Before You Start
            </h2>
            <p className="font-body text-body text-slate leading-relaxed mb-10 max-w-2xl mx-auto">
              We help your dentist show you exactly what your clear aligner results will
              look like. Using your dental scan, we create a precision 3D model and
              treatment animation — so you can see your future smile before committing
              to clear aligner treatment.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link to="/contact" className="btn-secondary">
                Ask Your Dentist About Us →
              </Link>
              <Link to="/contact" className="btn-primary">
                Find a Clear Aligner Doctor →
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-24 lg:py-32 bg-app-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="text-center mb-12">
            <SectionEyebrow text="FAQ" />
            <h2 className="font-display text-h2 lg:text-[40px] text-charcoal mt-4 leading-tight">
              Frequently Asked Questions About Clear Aligners
            </h2>
          </ScrollReveal>

          <div className="space-y-3">
            {faqs.map((f, i) => (
              <ScrollReveal key={f.q} delay={i * 0.05}>
                <div className="card-soft overflow-hidden">
                  <button
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full flex items-center justify-between p-6 text-left"
                    aria-expanded={openFaq === i}
                  >
                    <span className="font-display text-lg text-charcoal pr-6">{f.q}</span>
                    <ChevronDown
                      size={20}
                      className={`text-olive flex-shrink-0 transition-transform duration-300 ${
                        openFaq === i ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {openFaq === i && (
                    <div className="px-6 pb-6 -mt-1">
                      <p className="font-body text-slate leading-relaxed">{f.a}</p>
                    </div>
                  )}
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* DOCTOR CTA */}
      <section className="py-20 bg-grad-olive">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <ScrollReveal>
            <h2 className="font-display text-h2 lg:text-[40px] text-white mb-5 leading-tight">
              Are You a Dentist or Orthodontist?
            </h2>
            <p className="font-body text-body text-white/85 mb-8 max-w-xl mx-auto">
              Partner with Clear Aligners Hub to power your clear aligner cases with
              precision 3D models and treatment animations.
            </p>
            <Link to="/partner-with-us" className="btn-warm">
              <Check size={16} /> Partner With Us →
            </Link>
          </ScrollReveal>
        </div>
      </section>

      </main>

      <Footer />
    </div>
  );
};

export default ClearAligners;
