import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import { Link } from "react-router-dom";
import { Box, Play, SplitSquareHorizontal, ClipboardCheck, Globe } from "lucide-react";

const services = [
  {
    icon: Box,
    title: "3D Model Creation — Our Signature Service",
    desc: [
      "Every great treatment plan begins with a flawless digital model. When you send us your STL or PLY scan files, our specialist technicians transform them into photorealistic, measurement-accurate 3D models of your patient's current dentition.",
      "Using industry-leading modeling software and a meticulous 12-point quality review, we ensure every cusp, margin, and root is captured with ±0.05mm precision. The result is a digital twin of your patient's mouth that serves as the definitive foundation for treatment planning.",
      "Whether you're planning aligners, brackets, or surgical intervention, our 3D models give you the visual clarity and dimensional accuracy you need to plan with confidence.",
    ],
    specs: [
      ["Accepted Input", "STL, PLY, OBJ, Physical Impressions"],
      ["Output Formats", "STL, OBJ, high-res renders, web viewer file"],
      ["Accuracy", "±0.05mm"],
      ["Turnaround", "8 hours"],
      ["Complexity Tiers", "Simple / Moderate / Complex"],
    ],
  },
  {
    icon: Play,
    title: "Treatment Animation Video",
    desc: ["A cinematic step-by-step video showing the complete treatment journey — from Day 1 to final alignment. Your patients watch their teeth move into perfect position before a single aligner is made. Delivered in MP4 and WebM formats, optimized for sharing on any device."],
    specs: [["Format", "MP4 / WebM"], ["Duration", "15–30 seconds"], ["Delivery", "Included with 3D Model"]],
  },
  {
    icon: SplitSquareHorizontal,
    title: "Before & After Visualization",
    desc: ["Side-by-side renders of the current vs. predicted post-treatment smile — a powerful case acceptance tool. We produce high-resolution comparison images that your patients can take home, review with family, and use to commit to treatment."],
    specs: [["Format", "PNG / PDF"], ["Views", "Frontal, Lateral, Occlusal"], ["Delivery", "Included with 3D Model"]],
  },
  {
    icon: ClipboardCheck,
    title: "Case Planning & Consultation",
    desc: ["Our specialists review your submitted case, flag complexity factors, and consult on treatment staging — so you receive not just models, but clinical insight. We provide detailed reports on recommended staging, predicted difficulty, and alternative approaches."],
    specs: [["Report Format", "PDF"], ["Turnaround", "With model delivery"], ["Included", "Staging recommendations"]],
  },
  {
    icon: Globe,
    title: "3D Viewer & Patient Share Portal",
    desc: ["Coming soon: upload your approved model to our platform and share a private link with your patient. They open it on any device and explore their own 3D smile — no app download required. Full orbit controls, animation playback, and branded viewing experience."],
    comingSoon: true,
  },
];

const Services = () => (
  <div className="min-h-screen bg-app-white">
    <Navbar />
    <main id="main-content">
    <section className="pt-32 pb-20 bg-grad-hero">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <SectionEyebrow text="Our Services" />
          <h1 className="font-display text-h1 lg:text-hero text-charcoal mt-5 leading-[1.05]">
            Every Deliverable.<br />Engineered for Precision.
          </h1>
        </ScrollReveal>
      </div>
    </section>

    {services.map((s, i) => {
      const Icon = s.icon;
      const reversed = i % 2 === 1;
      return (
        <section key={s.title} className={`py-20 lg:py-28 ${i % 2 === 0 ? "bg-app-white" : "bg-cream"}`}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className={`grid lg:grid-cols-2 gap-12 lg:gap-16 items-start ${reversed ? "lg:grid-flow-dense" : ""}`}>
                <div className={reversed ? "lg:col-start-2" : ""}>
                  {s.comingSoon && (
                    <span className="inline-block text-xs px-3 py-1.5 rounded-full bg-[var(--accent-warm)]/15 text-[var(--accent-warm-hover)] font-bold uppercase tracking-wider mb-5">
                      Coming Soon
                    </span>
                  )}
                  <div className="w-16 h-16 rounded-2xl bg-olive-light flex items-center justify-center mb-6">
                    <Icon size={30} className="text-olive-dark" strokeWidth={1.6} />
                  </div>
                  <h2 className="font-display text-h3 lg:text-h2 text-charcoal mb-6 leading-tight">{s.title}</h2>
                  {s.desc.map((p, j) => (
                    <p key={j} className="font-body text-body text-slate leading-relaxed mb-4">{p}</p>
                  ))}
                  {!s.comingSoon && (
                    <Link to="/submit-case" className="btn-primary mt-6">
                      Submit a Case →
                    </Link>
                  )}
                </div>
                <div className={reversed ? "lg:col-start-1" : ""}>
                  {s.specs ? (
                    <div className="card-soft overflow-hidden">
                      <div className="px-6 py-4 border-b border-light bg-cream">
                        <span className="font-body text-sm font-semibold text-charcoal uppercase tracking-wider">Technical Specifications</span>
                      </div>
                      {s.specs.map(([k, v]) => (
                        <div key={k} className="flex border-b border-light last:border-0">
                          <div className="w-1/3 px-6 py-4 font-body text-sm text-muted-soft font-semibold">{k}</div>
                          <div className="w-2/3 px-6 py-4 font-body text-sm text-charcoal">{v}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="card-soft aspect-video flex items-center justify-center bg-cream">
                      <div className="text-center">
                        <span className="font-body text-sm text-[var(--accent-warm-hover)] font-semibold uppercase tracking-wider">Coming Q3 2026</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>
      );
    })}
    </main>
    <Footer />
  </div>
);

export default Services;
