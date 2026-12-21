import { defineHead, defineHandler } from 'void';

import { requireOrganisation } from '../../../../../../src/server/organisation-access';

export const head = defineHead(() => ({ title: 'Document Preferences' }));

export const loader = defineHandler(async (c) => {
  await requireOrganisation(c, { requiresManage: true });

  return {};
});
