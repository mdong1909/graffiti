import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { NEXT_PRIVATE_SIGNING_REASON } from './app';

describe('NEXT_PRIVATE_SIGNING_REASON', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('defaults to the Graffiti signing reason', () => {
    vi.stubEnv('NEXT_PRIVATE_SIGNING_REASON', undefined);

    expect(NEXT_PRIVATE_SIGNING_REASON()).toBe('Signed by Graffiti');
  });

  it('uses the default for an empty signing reason', () => {
    vi.stubEnv('NEXT_PRIVATE_SIGNING_REASON', '');

    expect(NEXT_PRIVATE_SIGNING_REASON()).toBe('Signed by Graffiti');
  });

  it('uses the configured signing reason verbatim', () => {
    vi.stubEnv('NEXT_PRIVATE_SIGNING_REASON', 'Signed by Objective');

    expect(NEXT_PRIVATE_SIGNING_REASON()).toBe('Signed by Objective');
  });
});
