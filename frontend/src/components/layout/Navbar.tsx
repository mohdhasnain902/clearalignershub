import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";

const navLinks = [
  { label: "For Doctors", href: "/partner-with-us" },
  { label: "For Patients", href: "/clear-aligners" },
  { label: "How It Works", href: "/how-it-works" },
  { label: "Pricing", href: "/pricing" },
];

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location]);

  return (
    <>
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 bg-app-white border-b ${
        scrolled ? "border-light shadow-[0_2px_20px_rgba(0,0,0,0.05)]" : "border-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 lg:h-20">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/logo.png" alt="Clear Aligners Hub" className="w-9 h-9 object-contain" />
            <span className="font-display text-xl text-charcoal">Clear Aligners Hub</span>
          </Link>

          <div className="hidden lg:flex items-center gap-8">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                className={`text-sm font-body font-medium transition-colors duration-200 ${
                  location.pathname === link.href
                    ? "text-olive"
                    : "text-slate hover:text-olive-dark"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="hidden lg:block">
            <Link to="/submit-case" className="btn-primary text-sm" style={{ padding: "10px 22px" }}>
              Submit a Case →
            </Link>
          </div>

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden text-charcoal p-2"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 top-16 bg-app-white z-40 flex flex-col items-center justify-center gap-8">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              to={link.href}
              className="font-display text-3xl text-charcoal hover:text-olive transition-colors"
            >
              {link.label}
            </Link>
          ))}
          <Link to="/submit-case" className="btn-primary mt-4">
            Submit a Case →
          </Link>
        </div>
      )}
    </nav>
    </>
  );
};

export default Navbar;
