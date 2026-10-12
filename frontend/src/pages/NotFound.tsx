import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";

const helpfulLinks = [
  { label: "Home", href: "/" },
  { label: "How It Works", href: "/how-it-works" },
  { label: "Pricing", href: "/pricing" },
  { label: "Case Gallery", href: "/case-gallery" },
  { label: "For Doctors", href: "/partner-with-us" },
  { label: "For Patients", href: "/clear-aligners" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-app-white flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 flex items-center justify-center bg-cream py-32 px-6">
        <div className="max-w-2xl text-center">
          <p className="font-body text-sm tracking-[0.18em] uppercase text-olive font-semibold mb-4">Error 404</p>
          <h1 className="font-display text-7xl text-charcoal mb-4">Page Not Found</h1>
          <p className="font-body text-lead text-slate mb-10">
            The page you're looking for doesn't exist or has been moved. Try one of the links below or head back home.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mb-10">
            {helpfulLinks.map((l) => (
              <Link
                key={l.href}
                to={l.href}
                className="px-4 py-2 rounded-lg bg-white border border-light text-slate hover:text-olive hover:border-olive transition-colors text-sm font-body"
              >
                {l.label}
              </Link>
            ))}
          </div>
          <Link to="/" className="btn-primary">Go to Home</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default NotFound;
