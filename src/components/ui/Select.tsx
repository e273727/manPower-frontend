import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import { inputBaseClass, inputErrorClass } from '../form/FormField';

interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'multiple' | 'size'> {
  hasError?: boolean;
  compact?: boolean;
  searchPlaceholder?: string;
  onCreateOption?: (searchText: string) => void;
  createOptionLabel?: (searchText: string) => string;
}

interface ParsedOption {
  value: string;
  label: string;
  disabled: boolean;
}

function extractText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return '';
}

function parseOptions(children: React.ReactNode): ParsedOption[] {
  const result: ParsedOption[] = [];

  const visit = (node: React.ReactNode) => {
    React.Children.forEach(node, (child) => {
      if (!React.isValidElement<Record<string, unknown>>(child)) return;

      if (child.type === React.Fragment) {
        visit(child.props.children as React.ReactNode);
        return;
      }

      if (child.type === 'optgroup') {
        visit(child.props.children as React.ReactNode);
        return;
      }

      if (child.type === 'option') {
        const label = extractText(child.props.children as React.ReactNode).trim();
        const rawValue = child.props.value;
        const value =
          rawValue === undefined || rawValue === null ? label : String(rawValue);
        result.push({
          value,
          label: label || value,
          disabled: Boolean(child.props.disabled),
        });
      }
    });
  };

  visit(children);
  return result;
}

export function Select({
  hasError,
  compact = false,
  searchPlaceholder = 'Search...',
  onCreateOption,
  createOptionLabel,
  className = '',
  children,
  value,
  defaultValue,
  onChange,
  disabled = false,
  id,
  name,
  required,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}: SelectProps) {
  const options = useMemo(() => parseOptions(children), [children]);
  const isControlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState<string>(
    defaultValue !== undefined ? String(defaultValue) : options[0]?.value ?? '',
  );
  const currentValue = isControlled ? String(value ?? '') : uncontrolledValue;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === currentValue),
    [options, currentValue],
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, query]);

  const trimmedQuery = query.trim();
  const hasExactMatch = useMemo(() => {
    if (!trimmedQuery) return true;
    const lowered = trimmedQuery.toLowerCase();
    return options.some((opt) => opt.label.trim().toLowerCase() === lowered);
  }, [options, trimmedQuery]);
  const showCreateAction = Boolean(onCreateOption && trimmedQuery.length >= 2 && !hasExactMatch);

  useEffect(() => {
    if (!open) return;

    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 0);

    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const idx = filteredOptions.findIndex(
      (opt) => opt.value === currentValue && !opt.disabled,
    );
    if (idx >= 0) {
      setHighlightedIndex(idx);
    } else {
      setHighlightedIndex(filteredOptions.findIndex((opt) => !opt.disabled));
    }
  }, [open, query, filteredOptions, currentValue]);

  useEffect(() => {
    if (!open || highlightedIndex < 0 || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(
      `[data-option-index="${highlightedIndex}"]`,
    );
    el?.scrollIntoView({ block: 'nearest' });
  }, [open, highlightedIndex]);

  function commitSelection(option: ParsedOption) {
    if (option.disabled) return;
    if (!isControlled) {
      setUncontrolledValue(option.value);
    }
    if (onChange) {
      const target = {
        value: option.value,
        name: name ?? '',
        id: id ?? '',
      } as HTMLSelectElement;
      const syntheticEvent = {
        target,
        currentTarget: target,
      } as React.ChangeEvent<HTMLSelectElement>;
      onChange(syntheticEvent);
    }
    setOpen(false);
    setQuery('');
    triggerRef.current?.focus();
  }

  function moveHighlight(step: 1 | -1) {
    if (filteredOptions.length === 0) return;
    let next = highlightedIndex;
    for (let i = 0; i < filteredOptions.length; i++) {
      next = (next + step + filteredOptions.length) % filteredOptions.length;
      if (!filteredOptions[next].disabled) {
        setHighlightedIndex(next);
        return;
      }
    }
  }

  function handleTriggerKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setOpen(true);
    }
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveHighlight(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveHighlight(-1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredOptions[highlightedIndex];
      if (target && !target.disabled) {
        commitSelection(target);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      setOpen(false);
      setQuery('');
      triggerRef.current?.focus();
    }
  }

  const triggerClass = compact
    ? `inline-flex items-center justify-between gap-2 min-w-[140px] max-w-full px-gutter-sm py-1.5 text-body-sm bg-surface-container-lowest border ${
        hasError ? 'border-error' : 'border-outline-variant'
      } rounded text-on-surface focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed ${className}`
    : `${hasError ? inputErrorClass : inputBaseClass} inline-flex items-center justify-between gap-2 text-left disabled:opacity-60 disabled:cursor-not-allowed ${className}`;

  const displayLabel = selectedOption ? selectedOption.label : options[0]?.label ?? '';
  const isPlaceholder =
    Boolean(selectedOption && selectedOption.value === '') || !selectedOption;

  return (
    <div ref={containerRef} className={`relative ${compact ? 'inline-block' : 'w-full'}`}>
      {name ? (
        <input type="hidden" name={name} value={currentValue} required={required} />
      ) : null}

      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (disabled) return;
          setOpen((prev) => {
            if (prev) setQuery('');
            return !prev;
          });
        }}
        onKeyDown={handleTriggerKeyDown}
        className={triggerClass}
      >
        <span className={`truncate ${isPlaceholder && !compact ? 'text-outline' : 'text-on-surface'}`}>
          {displayLabel}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-on-surface-variant transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          className={`absolute left-0 top-[calc(100%+4px)] z-50 ${
            compact
              ? 'min-w-[220px] max-w-[min(360px,calc(100vw-2rem))]'
              : 'w-full'
          } bg-surface-container-lowest border border-outline-variant rounded shadow-lg overflow-hidden`}
        >
          <div className="p-2 border-b border-outline-variant flex items-center gap-1.5 bg-surface-container-lowest">
            <Search className="w-3.5 h-3.5 text-outline shrink-0" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={searchPlaceholder}
              aria-label="Search options"
              className="w-full text-body-sm bg-transparent text-on-surface placeholder:text-outline focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="text-outline hover:text-on-surface"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          <ul
            ref={listRef}
            role="listbox"
            className="max-h-60 overflow-y-auto py-1 divide-y divide-outline-variant/40"
          >
            {filteredOptions.length === 0 && !showCreateAction ? (
              <li className="px-3 py-2 text-body-sm text-on-surface-variant text-center">
                No matching options
              </li>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = opt.value === currentValue;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <li key={`${opt.value}-${idx}`} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      data-option-index={idx}
                      disabled={opt.disabled}
                      onMouseEnter={() => {
                        if (!opt.disabled) setHighlightedIndex(idx);
                      }}
                      onClick={() => commitSelection(opt)}
                      className={`w-full px-3 py-1.5 text-left text-body-sm flex items-center justify-between gap-2 transition-colors ${
                        opt.disabled
                          ? 'text-outline cursor-not-allowed'
                          : isHighlighted
                            ? 'bg-surface-container-low text-on-surface'
                            : 'text-on-surface hover:bg-surface-container-low'
                      } ${isSelected ? 'font-label text-primary' : ''}`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5 shrink-0 text-primary" aria-hidden="true" />
                      ) : null}
                    </button>
                  </li>
                );
              })
            )}
            {showCreateAction ? (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    const text = trimmedQuery;
                    setOpen(false);
                    setQuery('');
                    onCreateOption?.(text);
                  }}
                  className="w-full px-3 py-2 text-left text-body-sm font-label text-primary hover:bg-surface-container-low flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {createOptionLabel ? createOptionLabel(trimmedQuery) : `Add "${trimmedQuery}"`}
                  </span>
                </button>
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
