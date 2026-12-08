export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function isNonNegativeNumber(value: string): boolean {
  if (value === '') return true;
  const n = Number(value);
  return !Number.isNaN(n) && n >= 0;
}
