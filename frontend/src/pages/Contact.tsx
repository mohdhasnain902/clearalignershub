import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollReveal from "@/components/ui/ScrollReveal";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import { Mail, MessageCircle, Clock, Globe, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";

const schema = z.object({
  name: z.string().min(1, "Required").max(100),
  email: z.string().email("Invalid email").max(255),
  phone: z.string().max(30).optional(),
  country: z.string().max(100).optional(),
  subject: z.string().min(1, "Required"),
  message: z.string().min(1, "Required").max(2000),
});

type FormData = z.infer<typeof schema>;

const Contact = () => {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = (_data: FormData) => setSent(true);

  const inputClass = "w-full px-4 py-3 rounded-lg bg-white border border-light text-charcoal font-body text-sm placeholder:text-muted-soft focus:outline-none focus:border-olive transition-colors";

  return (
    <div className="min-h-screen bg-app-white">
      <Navbar />
    <main id="main-content">
      <section className="pt-32 pb-20 bg-grad-hero">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <SectionEyebrow text="Contact" />
            <h1 className="font-display text-h1 lg:text-hero text-charcoal mt-5 mb-4 leading-[1.05]">Get in Touch</h1>
            <p className="font-body text-lead text-slate">For case submissions, partnerships, or general enquiries.</p>
          </ScrollReveal>
        </div>
      </section>

      <section className="py-20 bg-app-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12">
            <div>
              {sent ? (
                <ScrollReveal className="text-center py-16">
                  <CheckCircle2 size={56} className="text-[var(--color-success)] mx-auto mb-5" />
                  <h3 className="font-display text-h3 text-charcoal mb-3">Message Sent!</h3>
                  <p className="font-body text-slate">We'll respond within 2 hours.</p>
                </ScrollReveal>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <ScrollReveal>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <input {...register("name")} className={inputClass} placeholder="Your Name *" />
                        {errors.name && <p className="text-xs text-destructive mt-1">{errors.name.message}</p>}
                      </div>
                      <div>
                        <input {...register("email")} className={inputClass} placeholder="Email *" />
                        {errors.email && <p className="text-xs text-destructive mt-1">{errors.email.message}</p>}
                      </div>
                    </div>
                  </ScrollReveal>
                  <ScrollReveal>
                    <div className="grid grid-cols-2 gap-4">
                      <input {...register("phone")} className={inputClass} placeholder="Phone" />
                      <input {...register("country")} className={inputClass} placeholder="Country" />
                    </div>
                  </ScrollReveal>
                  <ScrollReveal>
                    <select {...register("subject")} className={inputClass}>
                      <option value="">Select Subject *</option>
                      {["General", "Submit a Case", "Partnership", "Technical"].map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    {errors.subject && <p className="text-xs text-destructive mt-1">{errors.subject.message}</p>}
                  </ScrollReveal>
                  <ScrollReveal>
                    <textarea {...register("message")} rows={5} className={inputClass} placeholder="Your Message *" />
                    {errors.message && <p className="text-xs text-destructive mt-1">{errors.message.message}</p>}
                  </ScrollReveal>
                  <ScrollReveal>
                    <button type="submit" className="btn-primary w-full justify-center">
                      Send Message →
                    </button>
                  </ScrollReveal>
                </form>
              )}
            </div>

            <ScrollReveal>
              <div className="space-y-6">
                <div className="card-soft p-6 space-y-4">
                  {[
                    { icon: Mail, text: "hello@clearalignershub.com" },
                    { icon: MessageCircle, text: "WhatsApp — Click to Chat" },
                    { icon: Clock, text: "Response time: Within 2 hours" },
                    { icon: Globe, text: "Serving doctors globally" },
                  ].map(({ icon: Icon, text }) => (
                    <div key={text} className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-olive-light flex items-center justify-center flex-shrink-0">
                        <Icon size={18} className="text-olive-dark" strokeWidth={1.8} />
                      </div>
                      <span className="font-body text-slate">{text}</span>
                    </div>
                  ))}
                </div>

                <Link to="/submit-case" className="btn-primary w-full justify-center">
                  Submit a Case
                </Link>

                <a href="#" className="btn-secondary w-full justify-center">
                  Book a Discovery Call
                </a>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>
      </main>
      <Footer />
    </div>
  );
};

export default Contact;
