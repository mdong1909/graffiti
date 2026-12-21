import { defineHandler, defineHead } from 'void';

import { requireSession } from '../../../../../src/server/require-session';

export const head = defineHead(() => ({ title: 'Documents' }));

export const loader = defineHandler((c) => {
  requireSession(c);

  return {};
});
