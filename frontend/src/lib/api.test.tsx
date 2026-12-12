import { describe, expect, it } from 'vitest';
import { resolveApiBase } from './api';

describe('resolveApiBase', () => {
  it('falls back to /api when VITE_API_BASE_URL is unset or blank', () => {
    expect(resolveApiBase(undefined)).toBe('/api');
    expect(resolveApiBase('')).toBe('/api');
    expect(resolveApiBase('   ')).toBe('/api');
  });

  it('appends /api when given a deployed backend origin without /api', () => {
    expect(resolveApiBase('https://mintpass-api.onrender.com')).toBe(
      'https://mintpass-api.onrender.com/api'
    );
    expect(resolveApiBase('https://mintpass-api.onrender.com/')).toBe(
      'https://mintpass-api.onrender.com/api'
    );
  });

  it('preserves /api without duplicating it when already present', () => {
    expect(resolveApiBase('/api')).toBe('/api');
    expect(resolveApiBase('https://mintpass-api.onrender.com/api')).toBe(
      'https://mintpass-api.onrender.com/api'
    );
    expect(resolveApiBase('https://mintpass-api.onrender.com/api/')).toBe(
      'https://mintpass-api.onrender.com/api'
    );
  });
});
