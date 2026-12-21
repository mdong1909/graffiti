import { defineHandler, defineHead } from 'void';

import { requireSession } from '../../../../../../src/server/require-session';

export const ssr = false;

export const head = defineHead(() => ({ title: 'Edit document' }));

export const loader = defineHandler(async (c) => {
  requireSession(c);

  return {};
});
