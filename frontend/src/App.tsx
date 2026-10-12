import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import Services from "./pages/Services.tsx";
import HowItWorks from "./pages/HowItWorks.tsx";
import Pricing from "./pages/Pricing.tsx";
import SubmitCase from "./pages/SubmitCase.tsx";
import CaseGallery from "./pages/CaseGallery.tsx";
import ThreeDViewer from "./pages/ThreeDViewer.tsx";
import About from "./pages/About.tsx";
import Contact from "./pages/Contact.tsx";
import ClearAligners from "./pages/ClearAligners.tsx";
import PartnerWithUs from "./pages/PartnerWithUs.tsx";
import NotFound from "./pages/NotFound.tsx";
import ScrollToTop from "./components/ScrollToTop";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/services" element={<Services />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/submit-case" element={<SubmitCase />} />
          <Route path="/case-gallery" element={<CaseGallery />} />
          <Route path="/3d-viewer" element={<ThreeDViewer />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/clear-aligners" element={<ClearAligners />} />
          <Route path="/partner-with-us" element={<PartnerWithUs />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
