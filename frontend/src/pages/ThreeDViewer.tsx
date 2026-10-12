import { useState } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import { Copy, Mail, MessageCircle, Download } from "lucide-react";

const ThreeDViewer = () => {
  const [email, setEmail] = useState("");

  return (
    <div className="min-h-screen bg-app-white">
      <Navbar />
    <main id="main-content">
      <section className="pt-32 pb-16 bg-grad-hero">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <SectionEyebrow text="Doctor Portal · Phase 2 Preview" />
            <h1 className="font-display text-h1 lg:text-hero text-charcoal mt-5 mb-4 leading-[1.05]">
              Manage Cases. Share Smiles.
            </h1>
            <p className="font-body text-lead text-slate max-w-2xl">
              A preview of the upcoming doctor portal — upload, track, and share precision 3D models with your patients.
            </p>
          </ScrollReveal>
        </div>
      </section>

      <section className="py-16 bg-cream">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Dashboard preview */}
          <div className="rounded-2xl border border-light bg-white overflow-hidden shadow-[0_20px_60px_rgba(44,51,41,0.10)] relative">
            {/* Top bar */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-light bg-cream">
              <div className="flex items-center gap-2">
                <img src="/logo.png" alt="" className="w-6 h-6" />
                <span className="font-display text-charcoal">Clear Aligners Hub Portal</span>
              </div>
              <div className="hidden md:flex gap-5">
                {["My Cases", "Shared Links", "Upload"].map(t => (
                  <span key={t} className="font-body text-sm text-slate hover:text-olive cursor-pointer">{t}</span>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-body text-sm text-slate hidden sm:inline">Your Practice</span>
                <div className="w-8 h-8 rounded-full bg-olive-light flex items-center justify-center font-body text-xs font-bold text-olive-dark">YP</div>
              </div>
            </div>

            <div className="flex flex-col lg:flex-row min-h-[500px]">
              {/* Left panel */}
              <div className="lg:w-56 border-b lg:border-b-0 lg:border-r border-light p-4 bg-cream/40">
                <h4 className="font-body text-xs uppercase tracking-wider text-muted-soft font-semibold mb-3">My Cases</h4>
                {[
                  { name: "Patient #001 — J.A.", status: "Delivered", color: "bg-[var(--color-success)]" },
                  { name: "Patient #002 — M.K.", status: "Delivered", color: "bg-[var(--color-success)]" },
                  { name: "Patient #003 — S.R.", status: "In Progress", color: "bg-[var(--accent-warm)]" },
                ].map((p, i) => (
                  <div key={i} className={`text-sm font-body px-3 py-2.5 rounded-lg mb-2 cursor-pointer ${i === 0 ? "bg-olive-light text-olive-dark font-semibold" : "text-slate hover:bg-white"}`}>
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${p.color}`} />
                      {p.name}
                    </div>
                    <span className="text-xs ml-4">{p.status}</span>
                  </div>
                ))}
                <button className="w-full mt-4 px-3 py-2.5 text-sm font-body text-olive border border-olive rounded-lg hover:bg-olive-light transition-colors font-semibold">
                  + Submit New Case
                </button>
              </div>

              {/* Center viewer */}
              <div className="flex-1 p-6">
                <div className="aspect-video rounded-xl bg-gradient-to-br from-[var(--bg-sage)] to-[var(--bg-olive-light)] flex items-center justify-center relative overflow-hidden border border-light">
                  <svg viewBox="0 0 200 240" className="w-32">
                    <path d="M100 12 C58 12 26 50 26 96 C26 152 58 218 100 230 C142 218 174 152 174 96 C174 50 142 12 100 12Z" fill="#FFFFFF" stroke="#6B7B3E" strokeWidth="2" />
                    <path d="M100 36 C68 36 44 66 44 100 C44 142 68 196 100 208" stroke="#6B7B3E" strokeWidth="1.2" opacity="0.5" fill="none" />
                  </svg>
                </div>
                <div className="flex flex-wrap gap-2 mt-4">
                  {["⟳ Reset", "⤡ Fullscreen", "📐 Measurements", "▶ Play Animation"].map(b => (
                    <span key={b} className="font-body text-xs text-slate px-3 py-2 rounded-lg bg-cream border border-light cursor-pointer hover:text-olive hover:border-olive transition-colors">{b}</span>
                  ))}
                </div>
              </div>

              {/* Right panel */}
              <div className="lg:w-72 border-t lg:border-t-0 lg:border-l border-light p-5 space-y-5 bg-white">
                <div>
                  <h4 className="font-body text-xs uppercase tracking-wider text-muted-soft font-semibold mb-3">Case Details</h4>
                  <div className="space-y-2 text-sm font-body text-slate">
                    <div>Patient: <span className="text-charcoal font-semibold">J.A.</span></div>
                    <div>Submitted: <span className="text-charcoal font-semibold">Apr 10, 2026</span></div>
                    <div className="flex items-center gap-2">Status: <span className="w-2 h-2 rounded-full bg-[var(--color-success)]" /> <span className="text-[var(--color-success)] font-semibold">DELIVERED</span></div>
                    <div>Type: <span className="text-charcoal font-semibold">Crowding — Upper</span></div>
                  </div>
                </div>

                <div className="border-t border-light pt-4">
                  <h4 className="font-body text-xs uppercase tracking-wider text-muted-soft font-semibold mb-3">Share with Patient</h4>
                  <div className="bg-cream rounded-lg px-3 py-2 mb-3 border border-light">
                    <span className="font-body text-xs text-slate break-all">clearalignershub.com/view/a3f9x2b</span>
                  </div>
                  <div className="flex gap-2">
                    {[{ icon: Copy, label: "Copy" }, { icon: Mail, label: "Email" }, { icon: MessageCircle, label: "Chat" }].map(({ icon: Icon, label }) => (
                      <button key={label} className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-body text-slate border border-light rounded hover:text-olive hover:border-olive transition-colors">
                        <Icon size={12} /> {label}
                      </button>
                    ))}
                  </div>
                  <p className="font-body text-xs text-[var(--accent-warm-hover)] mt-3 font-semibold">⚠ Sharing available at Phase 2 launch</p>
                </div>

                <div className="border-t border-light pt-4">
                  <h4 className="font-body text-xs uppercase tracking-wider text-muted-soft font-semibold mb-3">Download Files</h4>
                  <div className="space-y-2">
                    {["3D Model.stl", "Animation.mp4", "Renders.zip"].map(f => (
                      <button key={f} className="flex items-center gap-2 w-full px-3 py-2 text-sm font-body text-slate border border-light rounded-lg hover:text-olive hover:border-olive transition-colors">
                        <Download size={14} /> {f}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Coming soon overlay */}
            <div className="absolute inset-0 bg-white/75 backdrop-blur-[3px] flex items-center justify-center">
              <div className="text-center bg-white rounded-2xl px-8 py-7 shadow-xl border border-medium max-w-md mx-4">
                <span className="inline-block px-4 py-1.5 rounded-full bg-[var(--accent-warm)] text-charcoal text-xs font-bold uppercase tracking-wider mb-4">
                  Coming in Phase 2
                </span>
                <h3 className="font-display text-h3 text-charcoal mb-2 leading-tight">3D Viewer Portal</h3>
                <p className="font-body text-slate mb-2">Your approved models will be viewable and shareable here.</p>
                <p className="font-body text-sm text-muted-soft">Estimated launch: Q3 2026</p>
              </div>
            </div>
          </div>

          {/* Waitlist */}
          <div className="mt-12 rounded-2xl bg-charcoal p-8 lg:p-10">
            <div className="max-w-3xl mx-auto flex flex-col lg:flex-row items-center gap-6 text-center lg:text-left">
              <div className="flex-1">
                <h3 className="font-display text-h3 text-white mb-2 leading-tight">🚀 Be first to access the portal</h3>
                <p className="font-body text-white/70">Join the waitlist for priority access.</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="px-4 py-3 rounded-lg bg-white border border-light text-charcoal font-body text-sm placeholder:text-muted-soft focus:outline-none focus:border-[var(--accent-warm)] min-w-[240px]"
                />
                <button className="btn-warm justify-center">Join Waitlist</button>
              </div>
            </div>
          </div>
        </div>
      </section>
      </main>
      <Footer />
    </div>
  );
};

export default ThreeDViewer;
