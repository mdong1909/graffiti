import { describe, expect, it } from 'vite-plus/test';

import { getLandingPath } from './landing-path';

describe('getLandingPath', () => {
  const teams = [{ url: 'first' }, { url: 'second' }];

  it('opens the preferred team when the user still belongs to it', () => {
    expect(getLandingPath({ teams, preferredTeamUrl: 'second' })).toBe('/t/second/documents');
  });

  it('ignores a preferred team the user is not a member of', () => {
    expect(getLandingPath({ teams, preferredTeamUrl: 'someone-elses' })).toBe('/t/first/documents');
  });

  it('sends a user without teams to the organisations page', () => {
    expect(getLandingPath({ teams: [], preferredTeamUrl: 'second' })).toBe('/settings/organisations');
  });
});
