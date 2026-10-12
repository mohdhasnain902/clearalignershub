import { useState } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import { Check, Plus, Minus } from "lucide-react";
import { Link } from "react-router-dom";

const tiers = [
  {
    name: "Standard",
    subtitle: "Single Arch",
    price: "$XX",
    per: "per case",
    features: ["3D Model", "2 Renders", "Animation (single arch)", "8hr delivery", "Revisions: 1x"],
  },
  {
    name: "Professional",
    subtitle: "Full Mouth",
    price: "$XX",
    per: "per case",
    popular: true,
    features: ["3D Model", "4 Renders", "Animation (full mouth)", "8hr delivery", "Revisions: 2x"],
  },
  {
    name: "Complex",
    subtitle: "Surgical / Severe Cases",
    price: "Contact Us",
    per: "for quote",
    features: ["Full Service", "Dedicated Lead", "Priority Queue", "Consultation", "Revisions: 3x"],
  },
];

const faqs = [
  { q: "What file formats do you accept?", a: "We accept STL, PLY, and OBJ files from any intraoral scanner. We can also work with physical impressions shipped to our lab." },
  { q: "How long does delivery take?", a: "Standard turnaround is 8 hours from file receipt. Even faster expedited orders are available for an additional fee." },
  { q: "What's included in revisions?", a: "Each revision allows you to request adjustments to tooth positioning, staging, or render angles. We aim to get it perfect the first time." },
  { q: "Do you offer volume discounts?", a: "Yes — clinics submitting 10+ cases per month qualify for custom volume pricing. Contact us for a quote." },
  { q: "Is there a subscription required?", a: "No. We operate on simple per-case pricing. No subscriptions, no commitments, no lock-ins." },
];

const Pricing = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-app-white">
      <Navbar />
    <main id="main-content">
      <section className="pt-32 pb-20 bg-grad-hero">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <ScrollReveal>
            <SectionEyebrow text="Pricing" />
            <h1 className="font-display text-h1 lg:text-hero text-charcoal mt-5 mb-5 leading-[1.05]">
              Simple, Transparent Per-Case Pricing
            </h1>
            <p className="font-body text-lead text-slate">No subscriptions. No lock-ins. Pay only for what you submit.</p>
          </ScrollReveal>
        </div>
      </section>

      <section className="py-20 lg:py-24 bg-app-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {tiers.map((t, i) => (
              <ScrollReveal key={t.name} delay={i * 0.1}>
                <div className={`relative rounded-2xl border-2 p-8 h-full flex flex-col bg-white ${
                  t.popular
                    ? "border-olive shadow-[0_20px_60px_rgba(107,123,62,0.18)]"
                    : "border-light shadow-[0_2px_12px_rgba(44,51,41,0.06)]"
                }`}>
                  {t.popular && (
                    <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 text-xs font-bold px-4 py-1.5 rounded-full bg-olive text-white uppercase tracking-wider">
                      Most Popular
                    </span>
                  )}
                  <div className="mb-6">
                    <h3 className="font-display text-h4 text-charcoal">{t.name}</h3>
                    <p className="font-body text-sm text-slate mt-1">{t.subtitle}</p>
                  </div>
                  <div className="mb-8">
                    <span className="font-display text-5xl text-olive">{t.price}</span>
                    <span className="font-body text-sm text-slate ml-2">{t.per}</span>
                  </div>
                  <ul className="space-y-3 mb-8 flex-1">
                    {t.features.map(f => (
                      <li key={f} className="flex items-start gap-2.5 font-body text-slate">
                        <Check size={18} className="text-olive flex-shrink-0 mt-0.5" strokeWidth={2.5} /> {f}
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/submit-case"
                    className={`text-center justify-center ${t.popular ? "btn-primary" : "btn-secondary"}`}
                  >
                    {t.price === "Contact Us" ? "Get a Quote" : "Submit a Case →"}
                  </Link>
                </div>
              </ScrollReveal>
            ))}
          </div>

          <ScrollReveal className="mt-16">
            <div className="rounded-2xl bg-sage p-10 text-center">
              <h3 className="font-display text-h4 text-charcoal mb-3">Volume Discounts</h3>
              <p className="font-body text-body text-slate mb-6 max-w-lg mx-auto">Submitting 10+ cases/month? Contact us for a custom rate.</p>
              <Link to="/contact" className="btn-primary">
                Request Volume Pricing
              </Link>
            </div>
          </ScrollReveal>

          <ScrollReveal className="mt-20">
            <h3 className="font-display text-h2 text-charcoal mb-10 text-center leading-tight">Frequently Asked Questions</h3>
            <div className="space-y-3 max-w-2xl mx-auto">
              {faqs.map((f, i) => (
                <div key={i} className="rounded-xl border border-light bg-white overflow-hidden">
                  <button
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full flex items-center justify-between px-6 py-5 text-left hover:bg-cream transition-colors"
                  >
                    <span className="font-body text-charcoal font-semibold">{f.q}</span>
                    <span className="text-olive ml-4 flex-shrink-0">
                      {openFaq === i ? <Minus size={20} /> : <Plus size={20} />}
                    </span>
                  </button>
                  {openFaq === i && (
                    <div className="px-6 pb-5">
                      <p className="font-body text-slate leading-relaxed">{f.a}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>
      </main>
      <Footer />
    </div>
  );
};

export default Pricing;
