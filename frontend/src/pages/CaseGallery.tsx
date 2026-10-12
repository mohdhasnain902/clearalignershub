import { useState } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";

const categories = ["All", "Crowding", "Overbite", "Underbite", "Open Bite", "Spacing", "Full Mouth"];

const cases = [
  { id: "042", tag: "Crowding — Upper Arch", steps: 18, arch: "Upper", complexity: "Moderate", category: "Crowding" },
  { id: "078", tag: "Overbite — Full Mouth", steps: 24, arch: "Full", complexity: "Complex", category: "Overbite" },
  { id: "091", tag: "Spacing — Lower Arch", steps: 12, arch: "Lower", complexity: "Simple", category: "Spacing" },
  { id: "103", tag: "Underbite — Full Mouth", steps: 22, arch: "Full", complexity: "Complex", category: "Underbite" },
  { id: "115", tag: "Crowding — Lower Arch", steps: 16, arch: "Lower", complexity: "Moderate", category: "Crowding" },
  { id: "127", tag: "Open Bite — Upper Arch", steps: 20, arch: "Upper", complexity: "Moderate", category: "Open Bite" },
];

const CaseGallery = () => {
  const [filter, setFilter] = useState("All");
  const filtered = filter === "All" ? cases : cases.filter(c => c.category === filter);

  return (
    <div className="min-h-screen bg-app-white">
      <Navbar />
    <main id="main-content">
      <section className="pt-32 pb-16 bg-grad-hero">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <SectionEyebrow text="Case Gallery" />
            <h1 className="font-display text-h1 lg:text-hero text-charcoal mt-5 mb-4 leading-[1.05]">Clinical Cases — Before & After</h1>
            <p className="font-body text-lead text-slate max-w-2xl">
              Real 3D model work from our studio. Each case shows the precision we apply to every submission.
            </p>
          </ScrollReveal>
        </div>
      </section>

      <div className="sticky top-16 lg:top-20 z-30 bg-app-white border-b border-light py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex gap-2 overflow-x-auto">
            {categories.map(c => (
              <button
                key={c}
                onClick={() => setFilter(c)}
                className={`px-5 py-2 rounded-full font-body text-sm font-semibold whitespace-nowrap transition-all ${
                  filter === c
                    ? "bg-olive text-white"
                    : "bg-cream text-slate border border-light hover:border-olive"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>

      <section className="py-20 bg-cream">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filtered.map((c, i) => (
              <ScrollReveal key={c.id} delay={i * 0.05}>
                <div className="card-soft overflow-hidden h-full flex flex-col">
                  <div className="aspect-[4/3] bg-gradient-to-br from-[var(--bg-sage)] to-[var(--bg-olive-light)] relative flex items-center justify-center p-6">
                    <div className="flex gap-4 items-center">
                      <div className="w-24 h-24 rounded-xl bg-white border border-light flex items-center justify-center shadow-sm">
                        <span className="font-body text-xs text-slate font-bold uppercase tracking-wider">Before</span>
                      </div>
                      <span className="text-olive text-xl">→</span>
                      <div className="w-24 h-24 rounded-xl bg-olive text-white flex items-center justify-center shadow-md">
                        <span className="font-body text-xs font-bold uppercase tracking-wider">After</span>
                      </div>
                    </div>
                  </div>
                  <div className="p-6">
                    <div className="font-body text-xs text-muted-soft font-semibold uppercase tracking-wider mb-1">Case #{c.id}</div>
                    <div className="font-display text-h4 text-charcoal mb-3">{c.tag}</div>
                    <div className="flex flex-wrap gap-2">
                      <span className="text-xs font-body px-2.5 py-1 rounded-full bg-cream text-slate">Steps: {c.steps}</span>
                      <span className="text-xs font-body px-2.5 py-1 rounded-full bg-cream text-slate">Arch: {c.arch}</span>
                      <span className="text-xs font-body px-2.5 py-1 rounded-full bg-olive-light text-olive-dark">{c.complexity}</span>
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>

          <p className="font-body text-sm text-muted-soft text-center mt-16">
            Cases shown with doctor permission. Patient identities fully anonymized.
          </p>
        </div>
      </section>
      </main>
      <Footer />
    </div>
  );
};

export default CaseGallery;
