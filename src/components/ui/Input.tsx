import React from 'react';
import { inputBaseClass, inputErrorClass } from '../form/FormField';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export function Input({ hasError, className = '', ...props }: InputProps) {
  return (
    <input
      className={`${hasError ? inputErrorClass : inputBaseClass} ${className}`}
      {...props}
    />
  );
}
