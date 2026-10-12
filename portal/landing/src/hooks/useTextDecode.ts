import { useState, useEffect, useCallback } from 'react';

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789░▒▓█◆◇○●';

export function useTextDecode(text: string, delay: number = 0, duration: number = 800) {
  const [display, setDisplay] = useState('');
  const [isComplete, setIsComplete] = useState(false);

  const scramble = useCallback((t: string) => {
    return t.split('').map(c => c === ' ' ? ' ' : CHARS[Math.floor(Math.random() * CHARS.length)]).join('');
  }, []);

  useEffect(() => {
    const startTime = Date.now() + delay;
    let frame: number;

    const animate = () => {
      const now = Date.now();
      if (now < startTime) {
        setDisplay(scramble(text));
        frame = requestAnimationFrame(animate);
        return;
      }

      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const revealIndex = Math.floor(progress * text.length);

      const result = text.split('').map((char, i) => {
        if (i < revealIndex) return char;
        if (char === ' ') return ' ';
        return CHARS[Math.floor(Math.random() * CHARS.length)];
      }).join('');

      setDisplay(result);

      if (progress >= 1) {
        setDisplay(text);
        setIsComplete(true);
      } else {
        frame = requestAnimationFrame(animate);
      }
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [text, delay, duration, scramble]);

  return { display, isComplete };
}
