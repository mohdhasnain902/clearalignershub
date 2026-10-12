import { useTextDecode } from '@/hooks/useTextDecode';
import { motion } from 'framer-motion';
import ParticleField from './ParticleField';
import ToothWireframe from './ToothWireframe';

function StatCard({ label, value, delay, className = '' }: { label: string; value: string; delay: number; className?: string }) {
  return (
    <motion.div
      initial={{ scale: 0, rotate: 720, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={{ delay, duration: 0.8, type: 'spring', damping: 15 }}
      className={`glass-panel rounded-xl px-4 py-3 float-bob ${className}`}
    >
      <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">{label}</p>
      <p className="font-display text-lg font-bold text-primary neon-text">{value}</p>
    </motion.div>
  );
}

export default function HeroSection() {
  const line1 = useTextDecode('Precision 3D Models', 300, 800);
  const line2 = useTextDecode('Your Patients Will', 600, 800);
  const line3 = useTextDecode('Never Forget.', 900, 800);

  return (
    <section className="relative min-h-screen flex items-center overflow-hidden pt-16">
      <ParticleField />

      <div className="container mx-auto px-6 relative z-10">
        <div className="grid lg:grid-cols-[1.2fr_1fr] gap-12 items-center">
          {/* Left column */}
          <div>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="flex items-center gap-2 mb-6"
            >
              <span className="inline-block w-2 h-4 bg-primary animate-pulse" />
              <span className="font-mono text-xs tracking-[0.3em] text-primary">
                DIGITAL ORTHODONTIC DESIGN STUDIO
              </span>
            </motion.div>

            <h1 className="font-display text-5xl md:text-6xl lg:text-7xl font-extrabold leading-[1.05] mb-8">
              <span className="block">
                <span className="text-primary neon-text">{line1.display.split(' ')[0]}</span>{' '}
                <span className="text-foreground">{line1.display.split(' ').slice(1).join(' ')}</span>
              </span>
              <span className="block text-foreground">{line2.display}</span>
              <span className="block text-foreground/70">{line3.display}</span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.4 }}
              className="text-muted-foreground text-lg max-w-lg mb-10 leading-relaxed"
            >
              From raw intraoral scans to presentation-ready 3D case visualizations.
              Boutique quality, digital precision, delivered in 48 hours.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.6 }}
              className="flex flex-wrap gap-4"
            >
              <a
                href="#contact"
                data-clickable
                className="font-mono text-sm tracking-wider px-8 py-3.5 rounded-lg bg-primary text-primary-foreground hover:shadow-[0_0_30px_hsl(193,100%,50%,0.35)] hover:-translate-y-0.5 transition-all shimmer"
              >
                START A CASE
              </a>
              <a
                href="#services"
                data-clickable
                className="font-mono text-sm tracking-wider px-8 py-3.5 rounded-lg border border-border hover:border-primary/50 text-foreground transition-all hover:-translate-y-0.5"
              >
                EXPLORE SERVICES
              </a>
            </motion.div>
          </div>

          {/* Right column — 3D Viewer */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5, duration: 0.8 }}
            className="relative"
          >
            {/* Glassmorphism frame */}
            <div className="relative glass-panel-strong rounded-2xl overflow-hidden aspect-square max-w-lg mx-auto">
              {/* Corner brackets */}
              <svg className="absolute top-3 left-3 w-6 h-6 text-primary" viewBox="0 0 24 24">
                <path d="M2 8V2h6" stroke="currentColor" strokeWidth="1.5" fill="none" />
              </svg>
              <svg className="absolute top-3 right-3 w-6 h-6 text-primary" viewBox="0 0 24 24">
                <path d="M22 8V2h-6" stroke="currentColor" strokeWidth="1.5" fill="none" />
              </svg>
              <svg className="absolute bottom-3 left-3 w-6 h-6 text-primary" viewBox="0 0 24 24">
                <path d="M2 16v6h6" stroke="currentColor" strokeWidth="1.5" fill="none" />
              </svg>
              <svg className="absolute bottom-3 right-3 w-6 h-6 text-primary" viewBox="0 0 24 24">
                <path d="M22 16v6h-6" stroke="currentColor" strokeWidth="1.5" fill="none" />
              </svg>

              {/* Laser sweep */}
              <div className="laser-sweep" />

              {/* 3D tooth */}
              <ToothWireframe />
            </div>

            {/* Floating stat cards */}
            <StatCard
              label="Files Accepted"
              value="STL · PLY · OBJ"
              delay={1.8}
              className="absolute -left-4 top-1/4"
            />
            <StatCard
              label="Avg Delivery"
              value="48 hrs"
              delay={2.1}
              className="absolute -right-4 top-1/2 float-bob-delayed"
            />
            <StatCard
              label="Accuracy"
              value="±0.05mm"
              delay={2.4}
              className="absolute -left-2 bottom-12 float-bob-delayed-2"
            />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
