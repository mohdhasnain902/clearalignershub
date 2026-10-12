export default function Footer() {
  return (
    <footer className="border-t border-border/30 py-10">
      <div className="container mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded border border-primary/30 flex items-center justify-center">
            <span className="font-mono text-[8px] text-primary font-bold">CA</span>
          </div>
          <span className="font-display text-sm text-muted-foreground">
            ClearAligners<span className="text-primary">Hub</span>
          </span>
        </div>
        <p className="font-mono text-[10px] text-muted-foreground/50 tracking-wider">
          © 2026 CLEARALIGNERSHUB.COM — DIGITAL ORTHODONTIC DESIGN STUDIO
        </p>
      </div>
    </footer>
  );
}
