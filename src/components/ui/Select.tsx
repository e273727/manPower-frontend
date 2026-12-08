import React from 'react';
import { inputBaseClass, inputErrorClass } from '../form/FormField';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export function Select({ hasError, className = '', children, ...props }: SelectProps) {
  return (
    <select
      className={`${hasError ? inputErrorClass : inputBaseClass} ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}
