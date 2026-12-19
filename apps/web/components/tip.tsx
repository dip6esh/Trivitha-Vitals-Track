'use client';
import { useEffect, useRef, useState } from 'react';

// The small (?) that explains something on hover, tap or keyboard focus.
export function Tip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('click', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('click', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <span className={`tip ${open ? 'open' : ''}`} ref={ref}>
      <button type="button" aria-label="Help" aria-expanded={open} onClick={() => setOpen((o) => !o)}>?</button>
      <i role="tooltip">{text}</i>
    </span>
  );
}
