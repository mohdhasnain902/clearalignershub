import { motion } from 'framer-motion';
import ToothWireframe from './ToothWireframe';

export default function ViewerTeaser() {
  return (
    <section id="viewer" className="relative py-24 md:py-32 overflow-hidden" style={{ background: 'hsl(222, 75%, 3%)' }}>
      {/* Animated grid bg */}
      <div className="absolute inset-0 grid-bg opacity-40" />

      <div className="container mx-auto px-6 relative z-10">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left text */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
          >
            <span className="font-mono text-xs tracking-[0.3em] text-amber-glow mb-4 block">PHASE 2 — Q3 2026</span>
            <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mb-6">
              3D Viewer <span className="text-primary neon-text">Portal</span>
            </h2>
            <p className="text-muted-foreground text-lg leading-relaxed mb-8 max-w-md">
              Share interactive 3D models with patients through secure, branded links. 
              No app downloads needed — just stunning, real-time visualization in any browser.
            </p>

            <div className="space-y-4 mb-8">
              {['Shareable 3D links with expiry control', 'Before/after comparison slider', 'Treatment timeline animation', 'QR code generation for chairside'].map((f, i) => (
                <motion.div
                  key={f}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.2 + i * 0.1 }}
                  className="flex items-center gap-3"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  <span className="text-foreground/80 text-sm">{f}</span>
                </motion.div>
              ))}
            </div>

            <div className="flex items-center gap-4">
              <input
                type="email"
                placeholder="Enter email for early access"
                className="flex-1 bg-secondary border border-border rounded-lg px-4 py-3 font-mono text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-amber-glow/50 transition-colors"
              />
              <button
                data-clickable
                className="font-mono text-xs tracking-wider px-6 py-3 rounded-lg border border-amber-glow/40 text-amber-glow hover:bg-amber-glow/10 transition-colors amber-pulse"
              >
                NOTIFY ME
              </button>
            </div>
          </motion.div>

          {/* Right mockup */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="relative"
          >
            <div className="glass-panel rounded-2xl overflow-hidden border border-border/30">
              {/* Title bar */}
              <div className="flex items-center gap-2 px-4 py-3 border-b border-border/30">
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-destructive/60" />
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-glow/60" />
                  <div className="w-2.5 h-2.5 rounded-full bg-green-500/60" />
                </div>
                <span className="font-mono text-[10px] text-muted-foreground ml-2">ClearAlignersHub Portal</span>
                <div className="ml-auto flex gap-4">
                  <span className="font-mono text-[10px] text-muted-foreground/50">My Cases</span>
                  <span className="font-mono text-[10px] text-primary/50">Shared</span>
                </div>
              </div>

              <div className="flex">
                {/* Sidebar */}
                <div className="w-36 border-r border-border/20 p-3 hidden md:block">
                  <p className="font-mono text-[9px] text-muted-foreground/50 mb-3 tracking-widest">CASE LIST</p>
                  {['Patient A', 'Patient B', 'Patient C'].map((p, i) => (
                    <div key={p} className={`flex items-center gap-2 px-2 py-1.5 rounded text-xs mb-1 ${i === 0 ? 'bg-primary/10 text-primary' : 'text-muted-foreground'}`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${i === 0 ? 'bg-primary' : 'bg-muted-foreground/30'}`} />
                      <span className="font-mono text-[10px]">{p}</span>
                    </div>
                  ))}
                </div>

                {/* Viewer area */}
                <div className="flex-1 p-3">
                  <div className="rounded-xl overflow-hidden relative aspect-[4/3] bg-deep-space border border-border/20">
                    <ToothWireframe />
                    <div className="laser-sweep" />
                  </div>

                  {/* Controls */}
                  <div className="flex items-center gap-2 mt-3">
                    <button className="font-mono text-[9px] px-2 py-1 rounded border border-border/30 text-muted-foreground/50">▶ Play</button>
                    <button className="font-mono text-[9px] px-2 py-1 rounded border border-border/30 text-muted-foreground/50">⟳ Reset</button>
                    <button className="font-mono text-[9px] px-2 py-1 rounded border border-border/30 text-muted-foreground/50">⤢ Full</button>
                    <div className="ml-auto font-mono text-[9px] text-muted-foreground/30">TREATMENT TIMELINE</div>
                  </div>
                  <div className="h-1 bg-secondary rounded-full mt-2 overflow-hidden">
                    <motion.div
                      className="h-full bg-primary/50 rounded-full"
                      initial={{ width: '0%' }}
                      whileInView={{ width: '65%' }}
                      viewport={{ once: true }}
                      transition={{ delay: 0.5, duration: 2 }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Coming soon overlay */}
            <div className="absolute inset-0 rounded-2xl bg-deep-space/40 backdrop-blur-[1px] flex items-center justify-center">
              <div className="font-mono text-sm tracking-[0.2em] text-amber-glow amber-pulse px-6 py-3 rounded-xl border border-amber-glow/30 bg-deep-space/80">
                LAUNCHING Q3 2026
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
