import React from 'react';
import { inputBaseClass, inputErrorClass } from '../form/FormField';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { hasError, className = '', ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={`${hasError ? inputErrorClass : inputBaseClass} ${className}`}
      {...props}
    />
  );
});
