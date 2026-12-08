import { useState } from 'react';

export function usePagination(initialPage = 1, pageSize = 20) {
  const [page, setPage] = useState(initialPage);
  const resetPage = () => setPage(1);
  return { page, pageSize, setPage, resetPage };
}
