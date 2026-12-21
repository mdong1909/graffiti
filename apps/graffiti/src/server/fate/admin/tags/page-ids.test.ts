import { describe, expect, it } from 'vite-plus/test';

import { adminSubjectTagsId, parseAdminSubjectTagsId } from './page-ids';

describe('adminSubjectTagsId', () => {
  it('reads back the user or team an id was made from', () => {
    const userSubject = {
      type: 'user',
      userId: 12,
    } as const;

    const teamSubject = {
      type: 'team',
      teamId: 7,
    } as const;

    expect(parseAdminSubjectTagsId(adminSubjectTagsId(userSubject) ?? '')).toEqual(userSubject);
    expect(parseAdminSubjectTagsId(adminSubjectTagsId(teamSubject) ?? '')).toEqual(teamSubject);
  });

  it('gives no id for a subject without its id', () => {
    expect(
      adminSubjectTagsId({
        type: 'user',
      }),
    ).toBeNull();
  });
});

describe('parseAdminSubjectTagsId', () => {
  it('refuses unknown subject types and ids that are not numbers', () => {
    expect(parseAdminSubjectTagsId('group:1')).toBeNull();
    expect(parseAdminSubjectTagsId('user:abc')).toBeNull();
    expect(parseAdminSubjectTagsId('team:abc')).toBeNull();
    expect(parseAdminSubjectTagsId('team:')).toBeNull();
    expect(parseAdminSubjectTagsId('nothing')).toBeNull();
  });
});
