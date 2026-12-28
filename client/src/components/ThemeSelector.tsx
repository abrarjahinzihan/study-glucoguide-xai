import { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { THEME_OPTIONS, type ThemeId } from '../theme';

interface ThemeSelectorProps {
  theme: ThemeId;
  onChange: (theme: ThemeId) => void;
}

export function ThemeSelector({ theme, onChange }: ThemeSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const current = THEME_OPTIONS.find((t) => t.id === theme) ?? THEME_OPTIONS[1];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <div
        className="inline-flex items-stretch overflow-hidden rounded-lg border text-[12.5px] shadow-sm"
        style={{
          borderColor: 'var(--border-color)',
          backgroundColor: 'var(--card-bg)',
          color: 'var(--text-primary)',
        }}
      >
        <span
          className="flex items-center border-r px-2.5 py-1.5 text-[10.5px] font-bold uppercase tracking-wider"
          style={{
            borderColor: 'var(--border-color)',
            color: 'var(--text-muted)',
          }}
        >
          Theme
        </span>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="listbox"
          aria-expanded={open}
          className="flex items-center gap-1.5 px-2.5 py-1.5 font-semibold transition-opacity hover:opacity-80"
        >
          <span>{current.emoji}</span>
          <span>{current.label}</span>
          <ChevronDown className="ml-0.5 h-3.5 w-3.5 opacity-70" />
        </button>
      </div>

      {open && (
        <div
          role="listbox"
          aria-label="Choose theme"
          className="absolute right-0 top-full z-50 mt-1.5 w-44 overflow-hidden rounded-xl border p-1 shadow-lg"
          style={{
            borderColor: 'var(--border-color)',
            backgroundColor: 'var(--card-bg)',
            color: 'var(--text-primary)',
          }}
        >
          {THEME_OPTIONS.map((opt) => {
            const active = opt.id === theme;
            return (
              <button
                key={opt.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.id);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] font-medium transition-colors"
                style={{
                  backgroundColor: active ? 'var(--panel-bg)' : 'transparent',
                  fontWeight: active ? 600 : 500,
                }}
              >
                <span>{opt.emoji}</span>
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
