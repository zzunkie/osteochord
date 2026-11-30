import { describe, it, expect } from 'vitest';
import { DEFAULT_SAMPLE, sampleUrl } from './samples.ts';

describe('sampleUrl', () => {
  it('is found under the base path the site is served from', () => {
    expect(sampleUrl(DEFAULT_SAMPLE, '/')).toBe(`/samples/${DEFAULT_SAMPLE.file}`);
    expect(sampleUrl(DEFAULT_SAMPLE, '/osteochord/')).toBe(`/osteochord/samples/${DEFAULT_SAMPLE.file}`);
    expect(sampleUrl(DEFAULT_SAMPLE, '/osteochord')).toBe(`/osteochord/samples/${DEFAULT_SAMPLE.file}`);
  });
});
