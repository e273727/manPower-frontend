import React, { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';
import { inputBaseClass, inputErrorClass } from '../form/FormField';
import { MAX_DATE_INPUT, MIN_DATE_INPUT } from '../../utils/formatDate';

interface DatePickerProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  hasError?: boolean;
}

function isoToDisplay(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.slice(0, 10));
  if (!match) return '';
  const [, y, m, d] = match;
  return `${d}/${m}/${y}`;
}

function formatMaskedDdMmYyyy(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function parseDdMmYyyyToIso(
  display: string,
  minIso: string,
  maxIso: string,
): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(display);
  if (!match) return null;
  const d = Number(match[1]);
  const m = Number(match[2]);
  const y = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  if (
    parsed.getUTCFullYear() !== y ||
    parsed.getUTCMonth() !== m - 1 ||
    parsed.getUTCDate() !== d
  ) {
    return null;
  }
  const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  if (minIso && iso < minIso) return null;
  if (maxIso && iso > maxIso) return null;
  return iso;
}

export function DatePicker({
  hasError,
  className = '',
  min = MIN_DATE_INPUT,
  max = MAX_DATE_INPUT,
  value,
  onChange,
  disabled,
  id,
  name,
  required,
  placeholder = 'dd/mm/yyyy',
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  onBlur,
}: DatePickerProps) {
  const minIso = String(min || MIN_DATE_INPUT);
  const maxIso = String(max || MAX_DATE_INPUT);
  const isoValue = value !== undefined && value !== null ? String(value).slice(0, 10) : '';

  const [text, setText] = useState<string>(() => isoToDisplay(isoValue));
  const [invalidInput, setInvalidInput] = useState(false);
  const nativeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setText(isoToDisplay(isoValue));
    setInvalidInput(false);
  }, [isoValue]);

  function emitIsoChange(nextIso: string) {
    if (!onChange) return;
    const target = {
      value: nextIso,
      name: name ?? '',
      id: id ?? '',
    } as HTMLInputElement;
    const syntheticEvent = {
      target,
      currentTarget: target,
    } as React.ChangeEvent<HTMLInputElement>;
    onChange(syntheticEvent);
  }

  function handleTextChange(e: React.ChangeEvent<HTMLInputElement>) {
    const masked = formatMaskedDdMmYyyy(e.target.value);
    setText(masked);
    setInvalidInput(false);

    if (masked === '') {
      emitIsoChange('');
      return;
    }

    if (masked.length === 10) {
      const parsedIso = parseDdMmYyyyToIso(masked, minIso, maxIso);
      if (parsedIso) {
        emitIsoChange(parsedIso);
      } else {
        setInvalidInput(true);
      }
    }
  }

  function handleTextBlur(e: React.FocusEvent<HTMLInputElement>) {
    if (text !== '' && !parseDdMmYyyyToIso(text, minIso, maxIso)) {
      setInvalidInput(true);
    }
    onBlur?.(e);
  }

  function openCalendar() {
    if (disabled) return;
    const el = nativeRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
        return;
      } catch {
        // fallback below
      }
    }
    el.focus();
    el.click();
  }

  const showError = Boolean(hasError || invalidInput);

  return (
    <div className="relative w-full">
      <input
        id={id}
        name={name}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={10}
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-invalid={showError || ariaInvalid}
        aria-describedby={ariaDescribedBy}
        value={text}
        onChange={handleTextChange}
        onBlur={handleTextBlur}
        className={`${showError ? inputErrorClass : inputBaseClass} pr-9 tabular-nums ${className}`}
      />

      <input
        ref={nativeRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        min={minIso}
        max={maxIso}
        value={/^\d{4}-\d{2}-\d{2}$/.test(isoValue) ? isoValue : ''}
        onChange={(e) => {
          const nextIso = e.target.value;
          setText(isoToDisplay(nextIso));
          setInvalidInput(false);
          emitIsoChange(nextIso);
        }}
        className="sr-only"
      />

      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        onClick={openCalendar}
        aria-label="Open calendar"
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Calendar className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
