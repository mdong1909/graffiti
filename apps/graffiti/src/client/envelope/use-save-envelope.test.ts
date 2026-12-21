import { describe, expect, it } from 'vite-plus/test';

import { toSavedEnvelope } from './use-save-envelope';

const saved = {
  id: '3:envelope_1',
  title: 'Contract',
  externalId: null,
  visibility: 'EVERYONE',
  folderId: null,
  authOptions: '{"globalAccessAuth":["ACCOUNT"],"globalActionAuth":[]}',
  status: 'DRAFT',
};

describe('toSavedEnvelope', () => {
  it('gives the editor the saved values with auth options parsed from their JSON text', () => {
    expect(toSavedEnvelope(saved)).toEqual({
      title: 'Contract',
      externalId: null,
      visibility: 'EVERYONE',
      folderId: null,
      authOptions: {
        globalAccessAuth: ['ACCOUNT'],
        globalActionAuth: [],
      },
      status: 'DRAFT',
    });
  });

  it('refuses a result missing a saved value', () => {
    expect(() => toSavedEnvelope({ ...saved, status: undefined })).toThrow();
  });
});
