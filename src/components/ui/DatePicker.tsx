import React from 'react';
import { inputBaseClass, inputErrorClass } from '../form/FormField';

interface DatePickerProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  hasError?: boolean;
}

export function DatePicker({ hasError, className = '', ...props }: DatePickerProps) {
  return (
    <input
      type="date"
      className={`${hasError ? inputErrorClass : inputBaseClass} tabular-nums ${className}`}
      {...props}
    />
  );
}
