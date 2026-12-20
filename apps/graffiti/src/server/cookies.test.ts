import { describe, expect, it } from 'vite-plus/test';

import { readTheme, readUserPreferences } from './cookies';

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

describe('readUserPreferences', () => {
  it('reads valid preferences from the JSON cookie', () => {
    const cookie = `user-preferences=${encodeURIComponent(JSON.stringify({ folderSort: 'name-asc' }))}`;

    expect(readUserPreferences(cookie)).toEqual({ folderSort: 'name-asc' });
  });

  it('falls back to defaults for malformed percent encoding', () => {
    expect(readUserPreferences('user-preferences=%E0%A4%A')).toEqual({});
  });

  it('falls back to defaults for JSON that is not valid preferences', () => {
    expect(readUserPreferences(`user-preferences=${encodeURIComponent('{"folderSort":"bogus"}')}`)).toEqual({});
  });
});
