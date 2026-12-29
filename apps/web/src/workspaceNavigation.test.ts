import { describe, expect, it } from 'vitest';
import { workspaceFromSearch, workspacePages, workspaceUrl } from './workspaceNavigation';

describe('desktop workspace navigation', () => {
  it('supports every workspace and retains the original Operations deep link', () => {
    for (const page of workspacePages) expect(workspaceFromSearch('?page=' + page)).toBe(page);
    expect(workspaceFromSearch('?page=operations')).toBe('systems');
    expect(workspaceFromSearch('?page=unknown')).toBe('overview');
    expect(workspaceFromSearch('')).toBe('overview');
  });

  it('removes the retired workspaces and redirects legacy links to flight records', () => {
    expect(workspacePages).toEqual(['overview', 'live', 'systems', 'live-analytics', 'recordings', 'telemetry']);
    expect(workspaceFromSearch('?page=analytics')).toBe('recordings');
    expect(workspaceFromSearch('?page=reconstruction')).toBe('recordings');
  });

  it('preserves view and other query parameters when changing workspace', () => {
    const url = workspaceUrl('http://localhost:3000/?view=desktop&foo=bar#section', 'recordings');
    expect(url.searchParams.get('view')).toBe('desktop');
    expect(url.searchParams.get('foo')).toBe('bar');
    expect(url.searchParams.get('page')).toBe('recordings');
    expect(url.hash).toBe('#section');
  });
});
