import { motion } from 'framer-motion';
import { Mail, Clock, Shield } from 'lucide-react';

export default function ContactSection() {
  return (
    <section id="contact" className="relative py-24 md:py-32">
      <div className="container mx-auto px-6">
        <div className="grid lg:grid-cols-2 gap-12 max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <span className="font-mono text-xs tracking-[0.3em] text-primary mb-4 block">CONTACT</span>
            <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mb-6">
              Start Your <span className="text-primary neon-text">First Case</span>
            </h2>
            <p className="text-muted-foreground text-lg mb-8 leading-relaxed">
              Send us your scan files and requirements. We'll have a polished 3D model back to you within 48 hours.
            </p>

            <div className="space-y-5">
              {[
                { icon: <Mail size={16} />, label: 'Email', value: 'cases@clearalignershub.com' },
                { icon: <Clock size={16} />, label: 'Turnaround', value: '24-48 hours standard' },
                { icon: <Shield size={16} />, label: 'Security', value: 'HIPAA-compliant file transfer' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-4">
                  <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    {item.icon}
                  </div>
                  <div>
                    <p className="font-mono text-[10px] tracking-widest text-muted-foreground">{item.label.toUpperCase()}</p>
                    <p className="text-foreground text-sm">{item.value}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.form
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="glass-panel rounded-2xl p-8 space-y-5"
            onSubmit={(e) => e.preventDefault()}
          >
            <div>
              <label className="font-mono text-[10px] tracking-widest text-muted-foreground block mb-2">PRACTICE NAME</label>
              <input className="w-full bg-secondary border border-border rounded-lg px-4 py-3 text-sm text-foreground font-body placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 transition-colors" placeholder="Your practice name" />
            </div>
            <div>
              <label className="font-mono text-[10px] tracking-widest text-muted-foreground block mb-2">EMAIL</label>
              <input type="email" className="w-full bg-secondary border border-border rounded-lg px-4 py-3 text-sm text-foreground font-body placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 transition-colors" placeholder="you@practice.com" />
            </div>
            <div>
              <label className="font-mono text-[10px] tracking-widest text-muted-foreground block mb-2">CASE DETAILS</label>
              <textarea rows={4} className="w-full bg-secondary border border-border rounded-lg px-4 py-3 text-sm text-foreground font-body placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 transition-colors resize-none" placeholder="Describe your case requirements..." />
            </div>
            <button
              type="submit"
              data-clickable
              className="w-full font-mono text-sm tracking-wider px-8 py-3.5 rounded-lg bg-primary text-primary-foreground hover:shadow-[0_0_30px_hsl(193,100%,50%,0.35)] transition-all shimmer"
            >
              SUBMIT CASE
            </button>
          </motion.form>
        </div>
      </div>
    </section>
  );
}
