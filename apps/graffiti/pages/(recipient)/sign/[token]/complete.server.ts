import { FieldType } from '@graffiti/db/enums';
import { isSignupEnabledForProvider } from '@graffiti/lib/constants/auth';
import { loadRecipientBrandingByTeamId } from '@graffiti/lib/server-only/branding/load-recipient-branding';
import { getDocumentAndSenderByToken } from '@graffiti/lib/server-only/document/get-document-by-token';
import { isRecipientAuthorized } from '@graffiti/lib/server-only/document/is-recipient-authorized';
import { getFieldsForToken } from '@graffiti/lib/server-only/field/get-fields-for-token';
import { getRecipientByToken } from '@graffiti/lib/server-only/recipient/get-recipient-by-token';
import { getRecipientSignatures } from '@graffiti/lib/server-only/recipient/get-recipient-signatures';
import { getUserByEmail } from '@graffiti/lib/server-only/user/get-user-by-email';
import { defineHandler } from 'void';
import type { InferProps } from 'void';

import { getOptionalSessionState } from '../../../../src/server/require-session';

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = getOptionalSessionState()?.user;

  const token = c.req.param('token');

  if (!token) {
    return c.notFound();
  }

  const document = await getDocumentAndSenderByToken({
    token,
    requireAccessAuth: false,
  }).catch(() => null);

  if (!document || !document.documentData) {
    return c.notFound();
  }

  const branding = await loadRecipientBrandingByTeamId({ teamId: document.teamId });

  const [fields, recipient] = await Promise.all([
    getFieldsForToken({ token }),
    getRecipientByToken({ token }).catch(() => null),
  ]);

  if (!recipient) {
    return c.notFound();
  }

  const isDocumentAccessValid = await isRecipientAuthorized({
    type: 'ACCESS',
    documentAuthOptions: document.authOptions,
    recipient,
    userId: user?.id,
  });

  if (!isDocumentAccessValid) {
    return {
      isDocumentAccessValid: false,
      recipientEmail: recipient.email,
      branding,
    } as const;
  }

  const signatures = await getRecipientSignatures({ recipientId: recipient.id });
  const isExistingUser = await getUserByEmail({ email: recipient.email })
    .then((u) => !!u)
    .catch(() => false);

  const recipientName =
    recipient.name || fields.find((field) => field.type === FieldType.NAME)?.customText || recipient.email;

  const canSignUp = !isExistingUser && isSignupEnabledForProvider('email');

  const returnToHomePath = '/';

  return {
    isDocumentAccessValid: true,
    canSignUp,
    recipientName,
    recipientEmail: recipient.email,
    signatures,
    document,
    recipient,
    returnToHomePath,
    branding,
  };
});
