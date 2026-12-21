import { defineHandler, defineHead } from 'void';

import { requireSession } from '../../../../../src/server/require-session';

export const head = defineHead(() => ({ title: 'Active Sessions' }));

export const loader = defineHandler(async (c) => {
  requireSession(c);

  return {};
});
