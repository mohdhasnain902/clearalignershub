import { useEffect, useRef, useState } from 'react';

export default function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const auraRef = useRef<HTMLDivElement>(null);
  const [isHovering, setIsHovering] = useState(false);
  const mouse = useRef({ x: 0, y: 0 });
  const auraPos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    // Don't show custom cursor on touch devices
    if ('ontouchstart' in window) return;

    const move = (e: MouseEvent) => {
      mouse.current = { x: e.clientX, y: e.clientY };
      if (dotRef.current) {
        dotRef.current.style.transform = `translate(${e.clientX - 4}px, ${e.clientY - 4}px)`;
      }

      const target = e.target as HTMLElement;
      const clickable = target.closest('a, button, [role="button"], input, textarea, select, [data-clickable]');
      setIsHovering(!!clickable);
    };

    let frame: number;
    const lerp = () => {
      auraPos.current.x += (mouse.current.x - auraPos.current.x) * 0.1;
      auraPos.current.y += (mouse.current.y - auraPos.current.y) * 0.1;
      if (auraRef.current) {
        const size = isHovering ? 60 : 40;
        auraRef.current.style.transform = `translate(${auraPos.current.x - size / 2}px, ${auraPos.current.y - size / 2}px)`;
        auraRef.current.style.width = `${size}px`;
        auraRef.current.style.height = `${size}px`;
      }
      frame = requestAnimationFrame(lerp);
    };

    window.addEventListener('mousemove', move);
    frame = requestAnimationFrame(lerp);

    return () => {
      window.removeEventListener('mousemove', move);
      cancelAnimationFrame(frame);
    };
  }, [isHovering]);

  // Don't render on touch devices
  if (typeof window !== 'undefined' && 'ontouchstart' in window) return null;

  return (
    <>
      <div
        ref={dotRef}
        className="fixed top-0 left-0 w-2 h-2 rounded-full pointer-events-none z-[9999]"
        style={{ backgroundColor: 'hsl(38, 100%, 55%)' }}
      />
      <div
        ref={auraRef}
        className="fixed top-0 left-0 rounded-full pointer-events-none z-[9998] transition-[width,height] duration-200"
        style={{
          width: 40,
          height: 40,
          border: `1px solid hsl(193, 100%, 50%, ${isHovering ? 0.6 : 0.3})`,
          boxShadow: isHovering ? '0 0 20px hsl(193, 100%, 50%, 0.2)' : 'none',
        }}
      />
    </>
  );
}
