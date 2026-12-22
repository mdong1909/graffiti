import { FieldType } from "@graffiti/shared/records/enums.ts";
import { defineHandler } from "void";
import type { InferProps } from "void";

import { getUserByEmail } from "~/server/user/get-user-by-email";
import { getDocumentAndSenderByToken } from "~/tools/esignature/signing/get-document-by-token.server";
import { getFieldsForToken } from "~/tools/esignature/signing/get-fields-for-token.server";
import { getRecipientByToken } from "~/tools/esignature/signing/get-recipient-by-token.server";
import { isRecipientAuthorized } from "~/tools/esignature/signing/is-recipient-authorized.server";

import { getOptionalSessionState } from "../../../../src/server/require-session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = getOptionalSessionState()?.user;

  const token = c.req.param("token");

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

  const [fields, recipient] = await Promise.all([
    getFieldsForToken({ token }),
    getRecipientByToken({ token }).catch(() => null),
  ]);

  if (!recipient) {
    return c.notFound();
  }

  const isDocumentAccessValid = await isRecipientAuthorized({
    type: "ACCESS",
    documentAuthOptions: document.authOptions,
    recipient,
    userId: user?.id,
  });

  if (!isDocumentAccessValid) {
    return {
      isDocumentAccessValid: false,
      recipientEmail: recipient.email,
    } as const;
  }

  const isExistingUser = await getUserByEmail({ email: recipient.email })
    .then((u) => !!u)
    .catch(() => false);

  const recipientName =
    recipient.name ||
    fields.find((field) => field.type === FieldType.NAME)?.customText ||
    recipient.email;

  const returnToHomePath = "/";

  return {
    isDocumentAccessValid: true,
    canSignUp: !isExistingUser,
    recipientName,
    recipientEmail: recipient.email,
    document,
    recipient,
    returnToHomePath,
  };
});
