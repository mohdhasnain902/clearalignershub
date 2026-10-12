import { motion } from 'framer-motion';
import { Upload, Cpu, CheckCircle, Send } from 'lucide-react';

const steps = [
  { icon: <Upload size={20} />, title: 'Upload', description: 'Send us your STL, PLY, or OBJ files via our secure portal.' },
  { icon: <Cpu size={20} />, title: 'Process', description: 'Our team refines, cleans, and optimizes your 3D models.' },
  { icon: <CheckCircle size={20} />, title: 'Review', description: 'Preview your models in our interactive 3D viewer.' },
  { icon: <Send size={20} />, title: 'Deliver', description: 'Receive polished models ready for patient presentation.' },
];

export default function ProcessSection() {
  return (
    <section id="process" className="relative py-24 md:py-32 grid-bg">
      <div className="container mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <span className="font-mono text-xs tracking-[0.3em] text-primary mb-4 block">WORKFLOW</span>
          <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground">
            How It <span className="text-primary neon-text">Works</span>
          </h2>
        </motion.div>

        <div className="grid md:grid-cols-4 gap-8 max-w-4xl mx-auto">
          {steps.map((step, i) => (
            <motion.div
              key={step.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.15 }}
              className="text-center relative"
            >
              <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-4 text-primary pulse-glow">
                {step.icon}
              </div>
              <p className="font-mono text-[10px] tracking-widest text-muted-foreground mb-1">STEP {String(i + 1).padStart(2, '0')}</p>
              <h3 className="font-display text-lg font-bold text-foreground mb-2">{step.title}</h3>
              <p className="text-muted-foreground text-sm">{step.description}</p>

              {i < 3 && (
                <div className="hidden md:block absolute top-7 left-[calc(100%_-_16px)] w-[calc(100%_-_40px)] h-px bg-gradient-to-r from-primary/30 to-transparent" />
              )}
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
