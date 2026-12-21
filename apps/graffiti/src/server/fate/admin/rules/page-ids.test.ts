import { describe, expect, it } from 'vite-plus/test';

import { adminSubjectTagsId, parseAdminSubjectTagsId } from './page-ids';

describe('adminSubjectTagsId', () => {
  it('reads back the user or organisation an id was made from', () => {
    const userSubject = {
      type: 'user',
      userId: 12,
    } as const;

    const organisationSubject = {
      type: 'organisation',
      organisationId: 'org_a:b',
    } as const;

    expect(parseAdminSubjectTagsId(adminSubjectTagsId(userSubject) ?? '')).toEqual(userSubject);
    expect(parseAdminSubjectTagsId(adminSubjectTagsId(organisationSubject) ?? '')).toEqual(organisationSubject);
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
  it('refuses unknown subject types and user ids that are not numbers', () => {
    expect(parseAdminSubjectTagsId('team:1')).toBeNull();
    expect(parseAdminSubjectTagsId('user:abc')).toBeNull();
    expect(parseAdminSubjectTagsId('organisation:')).toBeNull();
    expect(parseAdminSubjectTagsId('nothing')).toBeNull();
  });
});
