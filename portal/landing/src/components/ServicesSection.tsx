import { useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { Box, Layers, RotateCcw, Scan, Eye } from 'lucide-react';

interface ServiceCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  index: number;
  isHero?: boolean;
  isComingSoon?: boolean;
}

function ServiceCard({ icon, title, description, index, isHero, isComingSoon }: ServiceCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouse = (e: React.MouseEvent) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    setTilt({
      x: (y - centerY) / 25,
      y: (centerX - x) / 25,
    });
  };

  const resetTilt = () => setTilt({ x: 0, y: 0 });

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: index * 0.1, duration: 0.5 }}
      ref={ref}
      onMouseMove={handleMouse}
      onMouseLeave={resetTilt}
      className={`relative group rounded-2xl p-6 md:p-8 transition-all duration-300 ${
        isHero
          ? 'holographic-border glass-panel-strong col-span-full'
          : isComingSoon
          ? 'glass-panel amber-pulse'
          : 'glass-panel hover:border-primary/30'
      }`}
      style={{
        transform: `perspective(2000px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
        transition: 'transform 0.1s ease-out',
      }}
      data-clickable
    >
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-4 ${
        isComingSoon ? 'bg-amber-glow/10 text-amber-glow' : 'bg-primary/10 text-primary'
      }`}>
        {icon}
      </div>

      <h3 className={`font-display text-xl font-bold mb-2 ${
        isComingSoon ? 'text-amber-glow' : 'text-foreground group-hover:text-primary'
      } transition-colors`}>
        {title}
        {isComingSoon && (
          <span className="ml-2 font-mono text-[10px] px-2 py-0.5 rounded-full border border-amber-glow/30 text-amber-glow uppercase tracking-wider">
            Coming Soon
          </span>
        )}
      </h3>

      <p className="text-muted-foreground text-sm leading-relaxed">{description}</p>

      {isHero && (
        <div className="mt-4 flex gap-3">
          <span className="font-mono text-[10px] px-3 py-1 rounded-full bg-primary/10 text-primary">RAW SCAN</span>
          <span className="font-mono text-[10px] px-3 py-1 rounded-full bg-electric-violet/10 text-electric-violet">→ AI CLEANUP</span>
          <span className="font-mono text-[10px] px-3 py-1 rounded-full bg-primary/10 text-primary">FINAL MODEL</span>
        </div>
      )}
    </motion.div>
  );
}

export default function ServicesSection() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });

  const services = [
    {
      icon: <Box size={20} />,
      title: '3D Model Creation',
      description: 'Transform raw intraoral scans into pristine, presentation-ready 3D models. We handle mesh cleanup, alignment, and optimization for any workflow.',
      isHero: true,
    },
    {
      icon: <Layers size={20} />,
      title: 'Treatment Staging',
      description: 'Sequential tooth movement visualizations that show your patients the full treatment journey from start to finish.',
    },
    {
      icon: <RotateCcw size={20} />,
      title: 'Before & After',
      description: 'Side-by-side and overlay comparisons that make treatment outcomes unmistakable. Perfect for consultations.',
    },
    {
      icon: <Scan size={20} />,
      title: 'Scan Optimization',
      description: 'Artifact removal, hole filling, mesh smoothing, and format conversion. We make your scans work everywhere.',
    },
    {
      icon: <Eye size={20} />,
      title: '3D Viewer Portal',
      description: 'Share interactive 3D models with patients via secure, branded links. No app downloads, no plugins — just stunning visualization.',
      isComingSoon: true,
    },
  ];

  return (
    <section id="services" ref={ref} className="relative py-24 md:py-32">
      <div className="container mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <span className="font-mono text-xs tracking-[0.3em] text-primary mb-4 block">SERVICES</span>
          <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground neon-flicker">
            Digital Design <span className="text-primary neon-text">Suite</span>
          </h2>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {services.map((s, i) => (
            <ServiceCard key={s.title} {...s} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
