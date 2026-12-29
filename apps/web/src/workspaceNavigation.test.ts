import { describe, expect, it } from 'vitest';
import { workspaceFromSearch, workspacePages, workspaceUrl } from './workspaceNavigation';

describe('desktop workspace navigation', () => {
  it('supports every workspace and retains the original Operations deep link', () => {
    for (const page of workspacePages) expect(workspaceFromSearch('?page=' + page)).toBe(page);
    expect(workspaceFromSearch('?page=operations')).toBe('systems');
    expect(workspaceFromSearch('?page=unknown')).toBe('overview');
    expect(workspaceFromSearch('')).toBe('overview');
  });

  it('preserves view and other query parameters when changing workspace', () => {
    const url = workspaceUrl('http://localhost:3000/?view=desktop&foo=bar#section', 'reconstruction');
    expect(url.searchParams.get('view')).toBe('desktop');
    expect(url.searchParams.get('foo')).toBe('bar');
    expect(url.searchParams.get('page')).toBe('reconstruction');
    expect(url.hash).toBe('#section');
  });
});
