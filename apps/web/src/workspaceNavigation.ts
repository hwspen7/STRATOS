export const workspacePages = [
  'overview', 'live', 'systems', 'live-analytics', 'recordings', 'telemetry',
] as const;

export type Workspace = typeof workspacePages[number];

/** Keep old workspace links usable after consolidating desktop navigation. */
export function workspaceFromSearch(search: string): Workspace {
  const page = new URLSearchParams(search).get('page');
  if (page === 'operations') return 'systems';
  if (page === 'analytics' || page === 'reconstruction') return 'recordings';
  return workspacePages.find(candidate => candidate === page) ?? 'overview';
}

export function workspaceUrl(href: string, page: Workspace): URL {
  const url = new URL(href);
  url.searchParams.set('page', page);
  return url;
}
