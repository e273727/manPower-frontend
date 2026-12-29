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
): { iso: string | null; error: string | null } {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(display);
  if (!match) {
    return { iso: null, error: 'Invalid date. Use dd/mm/yyyy format.' };
  }
  const d = Number(match[1]);
  const m = Number(match[2]);
  const y = Number(match[3]);
  if (m < 1 || m > 12) {
    return { iso: null, error: 'Invalid month. Use dd/mm/yyyy format (month 01–12).' };
  }
  if (d < 1 || d > 31) {
    return { iso: null, error: 'Invalid day. Use dd/mm/yyyy format (day 01–31).' };
  }
  const parsed = new Date(Date.UTC(y, m - 1, d));
  if (
    parsed.getUTCFullYear() !== y ||
    parsed.getUTCMonth() !== m - 1 ||
    parsed.getUTCDate() !== d
  ) {
    return { iso: null, error: 'Invalid calendar date. Use dd/mm/yyyy format.' };
  }
  const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  if (minIso && iso < minIso) {
    return { iso: null, error: `Date cannot be before ${isoToDisplay(minIso)}.` };
  }
  if (maxIso && iso > maxIso) {
    return { iso: null, error: `Date cannot be after ${isoToDisplay(maxIso)}.` };
  }
  return { iso, error: null };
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
  const [invalidMessage, setInvalidMessage] = useState<string | null>(null);
  const nativeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setText(isoToDisplay(isoValue));
    setInvalidMessage(null);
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
    setInvalidMessage(null);

    if (masked === '') {
      emitIsoChange('');
      return;
    }

    if (masked.length >= 2) {
      const dayNum = Number(masked.slice(0, 2));
      if (dayNum < 1 || dayNum > 31) {
        setInvalidMessage('Invalid day. Use dd/mm/yyyy format (day 01–31).');
        return;
      }
    }

    if (masked.length >= 5) {
      const monthNum = Number(masked.slice(3, 5));
      if (monthNum < 1 || monthNum > 12) {
        setInvalidMessage('Invalid month. Use dd/mm/yyyy format (month 01–12).');
        return;
      }
    }

    if (masked.length === 10) {
      const { iso, error } = parseDdMmYyyyToIso(masked, minIso, maxIso);
      if (iso) {
        emitIsoChange(iso);
      } else {
        setInvalidMessage(error);
      }
    }
  }

  function handleTextBlur(e: React.FocusEvent<HTMLInputElement>) {
    if (text !== '') {
      const { error } = parseDdMmYyyyToIso(text, minIso, maxIso);
      setInvalidMessage(error);
    } else {
      setInvalidMessage(null);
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

  const showError = Boolean(hasError || invalidMessage);

  return (
    <div className="w-full">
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
            setInvalidMessage(null);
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
      {invalidMessage ? (
        <p role="alert" className="font-body text-body-sm text-error mt-1">
          {invalidMessage}
        </p>
      ) : null}
    </div>
  );
}
