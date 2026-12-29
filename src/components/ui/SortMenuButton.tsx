import { useEffect, useRef, useState } from 'react';
import { ArrowUpDown, Check } from 'lucide-react';

export interface SortOption {
  label: string;
  value: string;
}

interface SortMenuButtonProps {
  value: string;
  defaultValue?: string;
  options: SortOption[];
  onChange: (value: string) => void;
  label?: string;
}

export function SortMenuButton({
  value,
  defaultValue,
  options,
  onChange,
  label = 'Sort',
}: SortMenuButtonProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeOption = options.find((o) => o.value === value);
  const isCustomSort = defaultValue !== undefined && value !== defaultValue;

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={activeOption ? `${label}: ${activeOption.label}` : label}
        title={activeOption ? `${label}: ${activeOption.label}` : label}
        className={`inline-flex items-center justify-center w-8 h-8 rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-primary ${
          isCustomSort || open
            ? 'border-primary bg-primary/10 text-primary'
            : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
        }`}
      >
        <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+4px)] z-50 min-w-[170px] bg-surface-container-lowest border border-outline-variant rounded shadow-lg py-1"
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full px-3 py-1.5 text-left text-body-sm flex items-center justify-between gap-3 transition-colors hover:bg-surface-container-low ${
                  selected ? 'font-label text-primary' : 'text-on-surface'
                }`}
              >
                <span className="whitespace-nowrap">{opt.label}</span>
                {selected ? <Check className="w-3.5 h-3.5 shrink-0 text-primary" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
