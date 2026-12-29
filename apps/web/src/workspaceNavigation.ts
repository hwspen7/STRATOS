export const workspacePages = [
  'overview', 'live', 'systems', 'live-analytics', 'analytics',
  'reconstruction', 'recordings', 'telemetry',
] as const;

export type Workspace = typeof workspacePages[number];

/** Existing links to the former Operations workspace still open its systems view. */
export function workspaceFromSearch(search: string): Workspace {
  const page = new URLSearchParams(search).get('page');
  if (page === 'operations') return 'systems';
  return workspacePages.find(candidate => candidate === page) ?? 'overview';
}

export function workspaceUrl(href: string, page: Workspace): URL {
  const url = new URL(href);
  url.searchParams.set('page', page);
  return url;
}
