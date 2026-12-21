import { defineHandler, defineHead } from 'void';

import { requireOrganisation } from '../../../../../../../src/server/organisation-access';

export const head = defineHead(() => ({ title: 'Organisation Group Settings' }));

export const loader = defineHandler(async (c) => {
  await requireOrganisation(c, { requiresManage: true });

  return {};
});
