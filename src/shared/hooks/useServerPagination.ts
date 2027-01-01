import { useEffect, useState } from 'react';

/** Derive page zero immediately when filters change, before a query can use the old page. */
export function useServerPagination(filters: unknown) {
  const key = JSON.stringify(filters);
  const [state, setState] = useState({ key, page: 0 });
  useEffect(() => { setState((previous) => previous.key === key ? previous : { key, page: 0 }); }, [key]);
  const page = state.key === key ? state.page : 0;
  return [page, (next: number) => setState({ key, page: Math.max(0, next) })] as const;
}
