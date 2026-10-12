import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import { Mail, MessageCircle, CheckCircle2 } from "lucide-react";

const schema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  email: z.string().email("Invalid email").max(255),
  phone: z.string().min(1, "Phone is required").max(30),
  country: z.string().min(1, "Country is required").max(100),
  clinic: z.string().min(1, "Clinic name is required").max(200),
  caseType: z.string().min(1, "Select a case type"),
  urgency: z.string().min(1, "Select urgency"),
  deliverables: z.array(z.string()).optional(),
  notes: z.string().max(2000).optional(),
  referral: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

const caseTypes = [
  "Single Arch (Upper)", "Single Arch (Lower)", "Full Mouth",
  "Pediatric", "Surgical / Complex", "Not Sure — Need Assessment",
];

const deliverableOptions = [
  "3D Model Files (STL/OBJ)", "High-Res Render Images",
  "Treatment Animation Video", "Before & After Visualization",
  "Case Planning Consultation",
];

const SubmitCase = () => {
  const [submitted, setSubmitted] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = (_data: FormData) => setSubmitted(true);

  if (submitted) {
    return (
      <div className="min-h-screen bg-app-white">
        <Navbar />
    <main id="main-content">
        <div className="pt-32 pb-20 flex items-center justify-center">
          <ScrollReveal className="text-center max-w-md mx-auto px-4">
            <CheckCircle2 size={72} className="text-[var(--color-success)] mx-auto mb-6" />
            <h2 className="font-display text-h2 text-charcoal mb-4 leading-tight">Your request has been received!</h2>
            <p className="font-body text-body text-slate">Our team will contact you within 2 hours with file submission instructions.</p>
          </ScrollReveal>
        </div>
        </main>
        <Footer />
      </div>
    );
  }

  const inputClass = "w-full px-4 py-3 rounded-lg bg-white border border-light text-charcoal font-body text-sm placeholder:text-muted-soft focus:outline-none focus:border-olive transition-colors";
  const labelClass = "block font-body text-sm text-charcoal font-semibold mb-2";
  const errorClass = "font-body text-xs text-destructive mt-1";

  return (
    <div className="min-h-screen bg-app-white">
      <Navbar />
      <section className="pt-32 pb-20 bg-grad-hero">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <SectionEyebrow text="Submit a Case" />
            <h1 className="font-display text-h1 lg:text-hero text-charcoal mt-5 mb-4 leading-[1.05]">Ready to Submit Your Case?</h1>
            <p className="font-body text-lead text-slate">Fill in the details below — we'll confirm receipt within 2 hours.</p>
          </ScrollReveal>
        </div>
      </section>

      <section className="py-16 bg-app-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-3 gap-12">
            <div className="lg:col-span-2">
              <ScrollReveal>
                <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent-warm)]/15 border border-[var(--accent-warm)]/30 mb-8">
                  <span className="font-body text-sm text-[var(--accent-warm-hover)] font-semibold">📋 Phase 1: Currently accepting cases via this form. Files will be requested via email after submission.</span>
                </div>
              </ScrollReveal>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                <ScrollReveal>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className={labelClass}>Full Name *</label>
                      <input {...register("name")} className={inputClass} placeholder="Dr. John Smith" />
                      {errors.name && <p className={errorClass}>{errors.name.message}</p>}
                    </div>
                    <div>
                      <label className={labelClass}>Email Address *</label>
                      <input {...register("email")} type="email" className={inputClass} placeholder="doctor@clinic.com" />
                      {errors.email && <p className={errorClass}>{errors.email.message}</p>}
                    </div>
                  </div>
                </ScrollReveal>

                <ScrollReveal>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className={labelClass}>Phone / WhatsApp *</label>
                      <input {...register("phone")} className={inputClass} placeholder="+1 234 567 890" />
                      {errors.phone && <p className={errorClass}>{errors.phone.message}</p>}
                    </div>
                    <div>
                      <label className={labelClass}>Country *</label>
                      <input {...register("country")} className={inputClass} placeholder="United Arab Emirates" />
                      {errors.country && <p className={errorClass}>{errors.country.message}</p>}
                    </div>
                  </div>
                </ScrollReveal>

                <ScrollReveal>
                  <label className={labelClass}>Clinic / Practice Name *</label>
                  <input {...register("clinic")} className={inputClass} placeholder="Smile Dental Clinic" />
                  {errors.clinic && <p className={errorClass}>{errors.clinic.message}</p>}
                </ScrollReveal>

                <ScrollReveal>
                  <label className={labelClass}>Case Type *</label>
                  <select {...register("caseType")} className={inputClass}>
                    <option value="">Select case type...</option>
                    {caseTypes.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                  {errors.caseType && <p className={errorClass}>{errors.caseType.message}</p>}
                </ScrollReveal>

                <ScrollReveal>
                  <label className={labelClass}>Urgency *</label>
                  <div className="flex flex-wrap gap-4">
                    {[["standard", "Standard (8hrs)"], ["urgent", "Urgent (4hrs, +fee)"], ["not-urgent", "Not Urgent (24hrs)"]].map(([v, l]) => (
                      <label key={v} className="flex items-center gap-2 cursor-pointer">
                        <input type="radio" {...register("urgency")} value={v} className="accent-[var(--olive-primary)]" />
                        <span className="font-body text-slate">{l}</span>
                      </label>
                    ))}
                  </div>
                  {errors.urgency && <p className={errorClass}>{errors.urgency.message}</p>}
                </ScrollReveal>

                <ScrollReveal>
                  <label className={labelClass}>Deliverables Needed</label>
                  <div className="space-y-2">
                    {deliverableOptions.map(d => (
                      <label key={d} className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" {...register("deliverables")} value={d} className="accent-[var(--olive-primary)]" />
                        <span className="font-body text-slate">{d}</span>
                      </label>
                    ))}
                  </div>
                </ScrollReveal>

                <ScrollReveal>
                  <label className={labelClass}>Additional Notes</label>
                  <textarea {...register("notes")} rows={4} className={inputClass} placeholder="Any special instructions or case details..." />
                </ScrollReveal>

                <ScrollReveal>
                  <label className={labelClass}>How did you hear about us?</label>
                  <select {...register("referral")} className={inputClass}>
                    <option value="">Select...</option>
                    {["Google Search", "Colleague Referral", "Social Media", "Conference / Event", "Other"].map(o => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </ScrollReveal>

                <ScrollReveal>
                  <button type="submit" className="btn-primary w-full justify-center text-base">
                    Submit Case Request →
                  </button>
                  <p className="font-body text-xs text-muted-soft text-center mt-3">🔒 Your data is handled securely. Files requested after confirmation.</p>
                </ScrollReveal>
              </form>
            </div>

            <div className="lg:col-span-1">
              <ScrollReveal>
                <div className="sticky top-28 space-y-6">
                  <div className="card-soft p-6">
                    <h3 className="font-display text-h4 text-charcoal mb-4">What Happens Next</h3>
                    <ol className="space-y-4">
                      {[
                        "We confirm your request (within 2 hrs)",
                        "We request your scan files",
                        "We begin modeling (8hrs)",
                        "Deliverables sent to your email",
                      ].map((s, i) => (
                        <li key={i} className="flex items-start gap-3">
                          <span className="w-7 h-7 rounded-full bg-olive text-white flex items-center justify-center flex-shrink-0 font-body text-sm font-bold">{i + 1}</span>
                          <span className="font-body text-slate text-sm pt-0.5">{s}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="card-soft p-6">
                    <h3 className="font-body text-charcoal font-semibold mb-3">Prefer to reach out directly?</h3>
                    <div className="space-y-3">
                      <a href="mailto:hello@clearalignershub.com" className="flex items-center gap-2 text-olive font-body font-semibold hover:text-olive-dark transition-colors">
                        <Mail size={16} /> Email Us
                      </a>
                      <a href="#" className="flex items-center gap-2 text-olive font-body font-semibold hover:text-olive-dark transition-colors">
                        <MessageCircle size={16} /> WhatsApp
                      </a>
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
};

export default SubmitCase;
