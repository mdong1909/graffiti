import { defineHandler, defineHead } from 'void';

import { requireTeamSettingsAccess } from '../../../../../../src/server/team-settings-access';

export const loader = defineHandler(async (c) => {
  await requireTeamSettingsAccess(c);

  return {};
});

export const head = defineHead(() => ({
  title: 'Document Preferences',
}));
