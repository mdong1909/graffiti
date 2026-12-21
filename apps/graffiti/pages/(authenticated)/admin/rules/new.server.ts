import { defineHandler, defineHead } from 'void';

import { requireAdmin } from '../../../../src/server/require-admin';

export const head = defineHead(() => ({ title: 'Create Rule' }));

export const loader = defineHandler((c) => {
  requireAdmin(c);

  return {};
});
