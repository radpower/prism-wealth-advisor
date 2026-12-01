import { useEffect, useRef, useState } from 'react';
import { formatEuro } from '../../lib/format';

interface AnimatedEuroProps {
  value: number;
  className?: string;
  flashOnChange?: boolean;
  sensitive?: boolean;
}

export function AnimatedEuro({
  value,
  className = '',
  flashOnChange = true,
  sensitive = true,
}: AnimatedEuroProps) {
  const [display, setDisplay] = useState(value);
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);
  const prevRef = useRef(value);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    if (Math.abs(to - from) < 0.005) {
      setDisplay(to);
      prevRef.current = to;
      return;
    }

    if (flashOnChange) {
      setFlash(to > from ? 'up' : 'down');
    }

    const duration = 340;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (to - from) * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(to);
        prevRef.current = to;
      }
    };

    rafId = requestAnimationFrame(tick);
    const clearFlash = window.setTimeout(() => setFlash(null), 680);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(clearFlash);
      prevRef.current = to;
    };
  }, [value, flashOnChange]);

  return (
    <span
      className={`tabular-nums ${sensitive ? 'money-sensitive' : ''} ${
        flash === 'up' ? 'animate-num-up' : flash === 'down' ? 'animate-num-down' : ''
      } ${className}`}
    >
      {formatEuro(display)}
    </span>
  );
}
