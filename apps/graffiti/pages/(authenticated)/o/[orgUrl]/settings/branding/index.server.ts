import { defineHead, defineHandler } from 'void';

import { requireOrganisation } from '../../../../../../src/server/organisation-access';

export const head = defineHead(() => ({ title: 'Branding Preferences' }));

export const loader = defineHandler(async (c) => {
  await requireOrganisation(c, { requiresManage: true });

  return {};
});
