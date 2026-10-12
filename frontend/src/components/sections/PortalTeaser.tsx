import { useState } from "react";
import { Link2, Smartphone, Play, Lock, Eye } from "lucide-react";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";

const features = [
  { icon: Link2, text: "Upload STL/PLY directly to your dashboard" },
  { icon: Eye, text: "Track case status in real-time" },
  { icon: Lock, text: "Generate patient share links with expiry control" },
  { icon: Smartphone, text: "Download deliverables instantly" },
  { icon: Play, text: "Embedded clear aligner treatment animations" },
];

const PortalTeaser = () => {
  const [email, setEmail] = useState("");

  return (
    <section className="py-24 lg:py-32 bg-app-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          <div>
            <ScrollReveal>
              <SectionEyebrow text="Doctor Portal · Coming Q3 2026" />
              <h2 className="font-display text-h2 lg:text-[40px] text-charcoal mt-4 mb-6 leading-tight">
                Manage Cases, Share Results
              </h2>
              <p className="font-body text-body text-slate mb-8 leading-relaxed">
                We're building a dedicated portal for clear aligner professionals. Upload
                cases, track progress, and generate private shareable links for your patients —
                all optimized for clear aligner workflows.
              </p>
            </ScrollReveal>

            <ScrollReveal delay={0.1}>
              <div className="space-y-3 mb-10">
                {features.map((f) => {
                  const Icon = f.icon;
                  return (
                    <div key={f.text} className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-olive-light flex items-center justify-center flex-shrink-0">
                        <Icon size={16} className="text-olive-dark" strokeWidth={1.8} />
                      </div>
                      <span className="font-body text-slate">{f.text}</span>
                    </div>
                  );
                })}
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.2}>
              <p className="font-body text-sm text-charcoal mb-3 font-semibold">
                Be among the first 100 doctors to access the portal.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 max-w-md">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="flex-1 px-4 py-3 rounded-lg bg-white border border-light text-charcoal font-body text-sm placeholder:text-muted-soft focus:outline-none focus:border-olive transition-colors"
                />
                <button className="btn-primary justify-center">
                  Join Waitlist →
                </button>
              </div>
            </ScrollReveal>
          </div>

          {/* Clean dashboard mockup */}
          <ScrollReveal delay={0.3}>
            <div className="relative">
              <div className="rounded-2xl border border-light bg-white overflow-hidden shadow-[0_20px_60px_rgba(44,51,41,0.10)]">
                <div className="flex items-center gap-2 px-4 py-3 border-b border-light bg-cream">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
                  <span className="font-body text-xs text-slate ml-3">Clear Aligners Hub Portal</span>
                </div>
                <div className="flex">
                  <div className="w-36 border-r border-light p-3 space-y-2 bg-cream/50">
                    <div className="font-body text-[10px] uppercase tracking-wider text-muted-soft mb-2">My Cases</div>
                    {[
                      { name: "Patient #001", active: true },
                      { name: "Patient #002", active: false },
                      { name: "Patient #003", active: false },
                    ].map((p) => (
                      <div
                        key={p.name}
                        className={`text-xs font-body px-2.5 py-2 rounded ${
                          p.active ? "bg-olive-light text-olive-dark font-semibold" : "text-slate"
                        }`}
                      >
                        ● {p.name}
                      </div>
                    ))}
                  </div>
                  <div className="flex-1 p-5">
                    <div className="aspect-video rounded-lg bg-gradient-to-br from-[var(--bg-sage)] to-[var(--bg-olive-light)] flex items-center justify-center mb-4 border border-light">
                      <svg viewBox="0 0 100 120" className="w-16">
                        <path d="M50 8 C28 8 14 28 14 52 C14 82 28 110 50 116 C72 110 86 82 86 52 C86 28 72 8 50 8Z" fill="#FFFFFF" stroke="#6B7B3E" strokeWidth="1.5" />
                      </svg>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-[10px] font-body px-2.5 py-1.5 rounded bg-olive-light text-olive-dark">▶ Play</span>
                      <span className="text-[10px] font-body px-2.5 py-1.5 rounded bg-cream text-slate">⟳ Reset</span>
                      <span className="text-[10px] font-body px-2.5 py-1.5 rounded bg-cream text-slate">⤡ Full</span>
                    </div>
                  </div>
                </div>
              </div>
              <span className="absolute -top-3 -right-3 px-3 py-1.5 rounded-full bg-[var(--accent-warm)] text-charcoal text-xs font-bold shadow-md">
                COMING SOON
              </span>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
};

export default PortalTeaser;
