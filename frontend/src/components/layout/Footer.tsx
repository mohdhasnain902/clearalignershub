import { Link } from "react-router-dom";
import { Linkedin, Instagram, Youtube, MessageCircle, Mail, Globe } from "lucide-react";

const Footer = () => (
  <footer className="bg-charcoal text-white">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
        <div>
          <div className="flex items-center gap-2.5 mb-4">
            <img src="/logo.png" alt="Clear Aligners Hub" className="w-9 h-9 object-contain bg-white rounded-md p-1" />
            <span className="font-display text-lg text-white">Clear Aligners Hub</span>
          </div>
          <p className="text-white/70 text-sm mb-6 leading-relaxed">
            Precision Digital Orthodontics for Clear Aligners.
          </p>
          <div className="flex gap-4">
            {[
              { Icon: Linkedin, href: "https://www.linkedin.com/company/clearalignershub", label: "LinkedIn" },
              { Icon: Instagram, href: "https://www.instagram.com/clearalignershub", label: "Instagram" },
              { Icon: Youtube, href: "https://www.youtube.com/@clearalignershub", label: "YouTube" },
              { Icon: MessageCircle, href: "https://wa.me/923000000000", label: "WhatsApp" },
            ].map(({ Icon, href, label }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="text-white/60 hover:text-white transition-colors"
              >
                <Icon size={18} />
              </a>
            ))}
          </div>
          <div className="mt-8 pt-6 border-t border-white/10">
            <p className="text-white/40 text-xs uppercase tracking-wider mb-1.5">Built by</p>
            <p className="font-body text-white text-sm font-semibold">Hafiz Muhammad Ali</p>
            <a
              href="mailto:mrnaeemsb@gmail.com"
              className="inline-flex items-center gap-1.5 text-white/70 text-sm hover:text-white transition-colors mt-1"
            >
              <Mail size={13} /> mrnaeemsb@gmail.com
            </a>
          </div>
        </div>

        <div>
          <h4 className="font-body font-semibold text-white mb-4 text-sm uppercase tracking-wider">For Doctors</h4>
          <ul className="space-y-2.5">
            {[
              { label: "Partner With Us", href: "/partner-with-us" },
              { label: "Submit a Case", href: "/submit-case" },
              { label: "Pricing", href: "/pricing" },
              { label: "Case Gallery", href: "/case-gallery" },
              { label: "Doctor Portal", href: "/3d-viewer" },
            ].map((l) => (
              <li key={l.href}>
                <Link to={l.href} className="text-white/70 text-sm hover:text-white transition-colors">{l.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="font-body font-semibold text-white mb-4 text-sm uppercase tracking-wider">For Patients</h4>
          <ul className="space-y-2.5">
            {[
              { label: "How Clear Aligners Work", href: "/clear-aligners" },
              { label: "Find a Doctor", href: "/contact" },
              { label: "Am I a Candidate?", href: "/clear-aligners" },
              { label: "How It Works", href: "/how-it-works" },
              { label: "About Us", href: "/about" },
            ].map((l) => (
              <li key={l.label}>
                <Link to={l.href} className="text-white/70 text-sm hover:text-white transition-colors">{l.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="font-body font-semibold text-white mb-4 text-sm uppercase tracking-wider">Contact</h4>
          <ul className="space-y-3 mb-6">
            <li className="text-white/70 text-sm">
              <a href="mailto:hello@clearalignershub.com" className="flex items-center gap-2 hover:text-white transition-colors">
                <Mail size={14} /> hello@clearalignershub.com
              </a>
            </li>
            <li className="text-white/70 text-sm">
              <a
                href="https://wa.me/923000000000"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 hover:text-white transition-colors"
              >
                <MessageCircle size={14} /> WhatsApp
              </a>
            </li>
            <li className="flex items-center gap-2 text-white/70 text-sm"><Globe size={14} /> Available Globally</li>
          </ul>
          <Link
            to="/submit-case"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white text-charcoal text-sm font-semibold hover:bg-[var(--bg-cream)] transition-all"
          >
            Submit a Case →
          </Link>
        </div>
      </div>

      <div className="mt-16 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-white/50 text-xs">
        <span>© 2026 Clear Aligners Hub. All Rights Reserved.</span>
        <a
          href="mailto:mrnaeemsb@gmail.com"
          className="hover:text-white transition-colors"
        >
          Designed & developed by Hafiz Muhammad Ali
        </a>
        <div className="flex gap-4">
          <a href="/privacy" className="hover:text-white transition-colors">Privacy Policy</a>
          <a href="/terms" className="hover:text-white transition-colors">Terms of Service</a>
          <span>clearalignershub.com</span>
        </div>
      </div>
    </div>
  </footer>
);

export default Footer;
