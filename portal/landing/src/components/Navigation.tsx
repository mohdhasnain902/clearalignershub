import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X } from 'lucide-react';

const links = [
  { label: 'Services', href: '#services' },
  { label: 'How It Works', href: '#process' },
  { label: '3D Viewer', href: '#viewer' },
  { label: 'Contact', href: '#contact' },
];

export default function Navigation() {
  const [open, setOpen] = useState(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass-panel-strong border-b border-border/30">
      <div className="container mx-auto px-6 h-16 flex items-center justify-between">
        <a href="/" className="flex items-center gap-2" data-clickable>
          <div className="w-8 h-8 rounded-lg border border-primary/40 flex items-center justify-center neon-border">
            <span className="font-mono text-xs text-primary font-bold">CA</span>
          </div>
          <span className="font-display font-bold text-foreground text-sm tracking-wider">
            ClearAligners<span className="text-primary">Hub</span>
          </span>
        </a>

        {/* Desktop */}
        <div className="hidden md:flex items-center gap-8">
          {links.map(l => (
            <a
              key={l.label}
              href={l.href}
              data-clickable
              className="font-mono text-xs tracking-widest text-muted-foreground hover:text-primary transition-colors"
            >
              {l.label.toUpperCase()}
            </a>
          ))}
          <a
            href="http://localhost:5174/login"
            data-clickable
            className="font-mono text-xs tracking-wider px-5 py-2 rounded-lg bg-primary text-primary-foreground hover:shadow-[0_0_25px_hsl(193,100%,50%,0.3)] transition-shadow shimmer"
          >
            SIGN IN
          </a>
          <a
            href="http://localhost:5174/register"
            data-clickable
            className="font-mono text-xs tracking-wider px-5 py-2 rounded-lg border border-primary/40 text-primary hover:bg-primary/10 transition-colors"
          >
            SIGN UP
          </a>
        </div>

        {/* Mobile toggle */}
        <button
          className="md:hidden text-foreground"
          onClick={() => setOpen(!open)}
          data-clickable
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden glass-panel-strong border-t border-border/30"
          >
            <div className="px-6 py-4 flex flex-col gap-3">
              {links.map(l => (
                <a
                  key={l.label}
                  href={l.href}
                  data-clickable
                  onClick={() => setOpen(false)}
                  className="font-mono text-xs tracking-widest text-muted-foreground hover:text-primary transition-colors py-2"
                >
                  {l.label.toUpperCase()}
                </a>
              ))}
              <a
                href="http://localhost:5174/login"
                data-clickable
                onClick={() => setOpen(false)}
                className="font-mono text-xs tracking-widest text-primary hover:text-primary/80 transition-colors py-2"
              >
                SIGN IN
              </a>
              <a
                href="http://localhost:5174/register"
                data-clickable
                onClick={() => setOpen(false)}
                className="font-mono text-xs tracking-widest text-primary hover:text-primary/80 transition-colors py-2"
              >
                SIGN UP
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
