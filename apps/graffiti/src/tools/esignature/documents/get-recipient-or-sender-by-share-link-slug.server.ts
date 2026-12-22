import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentShareLinks, envelopes, recipients, users } from "../../../../db/schema/index";

export type GetRecipientOrSenderByShareLinkSlugOptions = {
  slug: string;
};

export const getRecipientOrSenderByShareLinkSlug = async ({
  slug,
}: GetRecipientOrSenderByShareLinkSlugOptions) => {
  const shareLink = await db.query.documentShareLinks.findFirst({
    where: eq(documentShareLinks.slug, slug),
  });

  if (!shareLink) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Share link not found",
    });
  }

  const { envelopeId, email } = shareLink;

  // The link keeps the email as it was when the link was created, which can be a mixed-case
  // address that has since been lowercased on the user or recipient.
  const emails = [email, email.toLowerCase()];

  const [sender] = await db
    .select({
      email: users.email,
      name: users.name,
      signature: users.signature,
    })
    .from(users)
    .innerJoin(envelopes, and(eq(envelopes.userId, users.id), eq(envelopes.id, envelopeId)))
    .where(inArray(users.email, emails))
    .limit(1);

  if (sender) {
    return sender;
  }

  const recipient = await db.query.recipients.findFirst({
    where: and(eq(recipients.envelopeId, envelopeId), inArray(recipients.email, emails)),
    columns: {
      email: true,
      name: true,
    },
    with: {
      signatures: true,
    },
  });

  if (recipient) {
    return recipient;
  }

  throw new Error("Recipient or sender not found");
};
