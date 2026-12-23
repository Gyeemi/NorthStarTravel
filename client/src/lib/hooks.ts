import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { get } from './api';
import type { SiteInfo } from './types';

export const useSite = () => useQuery({ queryKey: ['site'], queryFn: () => get<SiteInfo>('/api/public/site'), staleTime: 60_000 });

/** Keeps <title> in sync during client-side navigation (the server already renders the right tags on first load). */
export function usePageTitle(title?: string, template = '%s | North Star Travel') {
  useEffect(() => {
    if (title) document.title = template.replace('%s', title);
  }, [title, template]);
}
