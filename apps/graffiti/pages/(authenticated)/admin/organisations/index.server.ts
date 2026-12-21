import { defineHandler, defineHead } from 'void';

import { requireAdmin } from '../../../../src/server/require-admin';

export const head = defineHead(() => ({ title: 'Manage organisations' }));

export const loader = defineHandler((c) => {
  requireAdmin(c);

  return {};
});
