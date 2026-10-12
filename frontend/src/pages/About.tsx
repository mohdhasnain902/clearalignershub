import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import { Gem, Globe, HandshakeIcon, ShieldCheck } from "lucide-react";
import dentistConsult from "@/assets/dentist-consult.jpg";
import OwnerSection from "@/components/sections/OwnerSection";

const certifications = ["FDA", "CE Mark", "ISO 13485", "DRAP", "GDPR", "HIPAA-aware"];

const About = () => (
  <div className="min-h-screen bg-app-white">
    <Navbar />
    <main id="main-content">
    <section className="pt-32 pb-20 bg-grad-hero">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <SectionEyebrow text="About Us" />
          <h1 className="font-display text-h1 lg:text-hero text-charcoal mt-5 leading-[1.05]">
            A Digital Lab Built for the World's Best Orthodontists
          </h1>
        </ScrollReveal>
      </div>
    </section>

    <section className="py-20 lg:py-24 bg-app-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <h2 className="font-display text-h2 text-charcoal mb-6 leading-tight">Our Mission</h2>
          <p className="font-body text-lead text-slate leading-relaxed mb-20">
            We exist to give orthodontists around the world access to the kind of precision digital treatment planning
            that was previously only available to the largest practices with the biggest budgets. Every doctor deserves
            a world-class digital lab — we are that lab.
          </p>
        </ScrollReveal>

        <ScrollReveal>
          <div className="rounded-2xl overflow-hidden shadow-[0_20px_60px_rgba(44,51,41,0.12)] aspect-[16/9] mb-20">
            <img
              src={dentistConsult}
              alt="Dentist consulting a patient with a 3D smile preview"
              className="w-full h-full object-cover"
              loading="lazy"
              width={1280}
              height={896}
            />
          </div>
        </ScrollReveal>

        <ScrollReveal>
          <h2 className="font-display text-h2 text-charcoal mb-10 leading-tight">What Makes Us Different</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-20">
            {[
              { icon: Gem, title: "Boutique Quality", body: "Each case handled by a specialist, not automated. Every model hand-verified to ±0.05mm accuracy." },
              { icon: Globe, title: "Global Reach", body: "Delivering to doctors in 20+ countries. 24/7 availability across all time zones." },
              { icon: HandshakeIcon, title: "Zero Lock-in", body: "Per-case pricing, no commitments. Your data is yours. Switch anytime — but you won't want to." },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="card-soft p-7">
                  <div className="w-12 h-12 rounded-xl bg-olive-light flex items-center justify-center mb-5">
                    <Icon size={22} className="text-olive-dark" strokeWidth={1.6} />
                  </div>
                  <h3 className="font-display text-h4 text-charcoal mb-3">{item.title}</h3>
                  <p className="font-body text-slate leading-relaxed">{item.body}</p>
                </div>
              );
            })}
          </div>
        </ScrollReveal>

        <ScrollReveal>
          <h2 className="font-display text-h2 text-charcoal mb-10 leading-tight">Global Reach</h2>
          <div className="rounded-2xl bg-sage p-10 mb-20 relative overflow-hidden">
            <div className="aspect-[2/1] flex items-center justify-center relative">
              <svg viewBox="0 0 800 400" className="w-full h-full opacity-50">
                <ellipse cx="400" cy="200" rx="350" ry="170" fill="none" stroke="var(--olive-primary)" strokeWidth="0.8" />
                <ellipse cx="400" cy="200" rx="250" ry="120" fill="none" stroke="var(--olive-primary)" strokeWidth="0.5" />
                {[[200,130],[300,100],[400,90],[500,110],[600,140],[350,180],[450,160],[250,200],[550,190],[380,250],[420,220],[300,280],[500,270],[180,170],[620,200],[480,300],[320,150]].map(([x,y], i) => (
                  <circle key={i} cx={x} cy={y} r="4" fill="var(--olive-primary)" opacity="0.7">
                    <animate attributeName="opacity" values="0.4;0.9;0.4" dur={`${2 + i * 0.3}s`} repeatCount="indefinite" />
                  </circle>
                ))}
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center bg-white/80 rounded-2xl px-8 py-6 backdrop-blur-sm">
                  <div className="font-display text-6xl text-olive mb-1 leading-none">20+</div>
                  <div className="font-body text-slate mt-2">Countries Served</div>
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal>
          <h2 className="font-display text-h2 text-charcoal mb-10 leading-tight">Certifications & Compliance</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {certifications.map(c => (
              <div key={c} className="card-soft p-5 flex items-center justify-center">
                <div className="text-center">
                  <ShieldCheck size={24} className="text-olive mx-auto mb-2" strokeWidth={1.6} />
                  <span className="font-body text-xs font-semibold text-charcoal uppercase tracking-wider">{c}</span>
                </div>
              </div>
            ))}
          </div>
        </ScrollReveal>

        <ScrollReveal>
          <OwnerSection title="Built By" />
        </ScrollReveal>
      </div>
    </section>
    </main>
    <Footer />
  </div>
);

export default About;
