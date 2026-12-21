import { defineHandler, defineHead } from 'void';

import { redirectNumericDocumentId } from '../../../../../../src/server/document-id-redirect';
import { requireSession } from '../../../../../../src/server/require-session';

export const head = defineHead(() => ({ title: 'Document' }));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);

  const redirect = await redirectNumericDocumentId({
    c,
    userId: user.id,
    teamUrl: c.req.param('teamUrl') ?? '',
    id: c.req.param('id') ?? '',
  });

  return redirect ?? {};
});
