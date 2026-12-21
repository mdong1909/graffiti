import { describe, expect, it } from 'vite-plus/test';

import { readTheme } from './cookies';

describe('readTheme', () => {
  it('reads a known theme from among other cookies', () => {
    expect(readTheme('a=1; theme=dark; b=2')).toBe('dark');
  });

  it('ignores an unknown theme value', () => {
    expect(readTheme('theme=purple')).toBeNull();
  });

  it('treats a malformed percent-encoded value as absent', () => {
    expect(readTheme('theme=%')).toBeNull();
  });
});
