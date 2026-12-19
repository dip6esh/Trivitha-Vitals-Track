'use client';
import { useEffect, useState } from 'react';
import { Icon } from './icons';

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const saved = localStorage.getItem('theme');
    setDark(saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
  }, []);

  function flip() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    try { localStorage.setItem('theme', next ? 'dark' : 'light'); } catch {}
  }

  return (
    <button type="button" className="ib quiet" onClick={flip} aria-label="Switch light or dark" title="Switch light or dark">
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
}
