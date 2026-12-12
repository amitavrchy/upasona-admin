import { describe, expect, it } from 'vitest';
import doc from '../generated/openapi.json';
import { NAV, RESOURCES, SHARED_REFS } from './resources';

const paths = new Set(Object.keys((doc as { paths: Record<string, unknown> }).paths));

describe('resources', () => {
  it('every content type exists in the API (list + create, item update)', () => {
    for (const res of RESOURCES) {
      expect(paths.has(`/admin/${res.path}`), res.path).toBe(true);
      expect(paths.has(`/admin/${res.path}/{id}`), `${res.path}/{id}`).toBe(true);
    }
  });

  it('reference targets are known resources', () => {
    const known = new Set(RESOURCES.map((r) => r.path));
    for (const target of [...Object.values(SHARED_REFS), ...RESOURCES.flatMap((r) => Object.values(r.refs ?? {}))]) expect(known.has(target), target).toBe(true);
  });

  it('lists the video library in the sidebar', () => {
    const items = NAV.flatMap((g) => g.items);
    expect(items).toContainEqual({ label: 'Videos', href: '/c/videos', module: 'videos' });
  });
});
