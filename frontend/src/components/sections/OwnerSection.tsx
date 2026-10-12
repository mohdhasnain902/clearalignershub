import { Mail } from "lucide-react";
import hafizAli from "@/assets/hafiz-muhammad-ali.jpg";

interface OwnerSectionProps {
  title?: string;
}

const OwnerSection = ({ title = "Built By" }: OwnerSectionProps) => (
  <div>
    <h2 id="owner-heading" className="font-display text-h2 text-charcoal mb-10 leading-tight">{title}</h2>
    <div className="card-soft p-8 sm:p-10 flex flex-col sm:flex-row items-center sm:items-start gap-8">
      <img
        src={hafizAli}
        alt="Hafiz Muhammad Ali — Founder and Developer of Clear Aligners Hub"
        className="w-48 h-48 sm:w-56 sm:h-56 rounded-2xl object-cover object-top flex-shrink-0 shadow-[0_12px_32px_rgba(44,51,41,0.15)]"
        loading="lazy"
        width={224}
        height={224}
      />
      <div className="text-center sm:text-left">
        <h3 className="font-display text-h3 text-charcoal mb-1">Hafiz Muhammad Ali</h3>
        <p className="font-body text-sm font-semibold text-olive-dark uppercase tracking-wider mb-4">
          Founder & Developer
        </p>
        <p className="font-body text-slate leading-relaxed mb-5">
          Clear Aligners Hub was designed and built by Hafiz Muhammad Ali — combining digital
          orthodontic expertise with modern web technology to make precision aligner planning
          accessible to doctors everywhere.
        </p>
        <a
          href="mailto:mrnaeemsb@gmail.com"
          className="inline-flex items-center gap-2 font-body text-sm font-semibold text-olive-dark hover:text-olive transition-colors"
        >
          <Mail size={16} /> mrnaeemsb@gmail.com
        </a>
      </div>
    </div>
  </div>
);

export default OwnerSection;
