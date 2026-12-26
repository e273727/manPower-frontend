import { NavigateFunction } from 'react-router-dom';

export function goBack(navigate: NavigateFunction, fallbackPath: string): void {
  const historyIdx = (window.history.state as { idx?: number } | null)?.idx;
  if (typeof historyIdx === 'number' && historyIdx > 0) {
    navigate(-1);
  } else {
    navigate(fallbackPath);
  }
}
