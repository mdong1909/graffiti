import { db } from "@db/client";
import { documentMetas, recipients } from "@db/schema/index";
import { assertFound } from "@db/seed/utils";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { SigningStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { apiSeedPendingDocument } from "../../fixtures/api-seeds";
import { postSignRoute, readSignRouteError } from "../../fixtures/signing";
import { expect, test } from "../../fixtures/test";

test("a recipient can reject a document only when its current settings allow rejection", async ({
  request,
}) => {
  const { envelope, distributeResult } = await apiSeedPendingDocument({
    meta: {
      allowDocumentRejection: false,
    },
  });
  const [recipient] = distributeResult.recipients;
  const reason = "Incorrect payment terms";

  const rejectDocument = async () =>
    await postSignRoute(request, recipient.token, "reject", {
      envelopeId: envelope.id,
      reason,
    });

  const getRecipient = async () =>
    assertFound(
      await db.query.recipients.findFirst({
        where: eq(recipients.id, recipient.id),
        columns: {
          signingStatus: true,
          rejectionReason: true,
        },
      }),
      "recipient",
    );

  const denied = await rejectDocument();
  expect(denied.status()).toBe(400);
  expect((await readSignRouteError(denied))?.code).toBe(AppErrorCode.INVALID_REQUEST);
  expect(await getRecipient()).toMatchObject({
    signingStatus: SigningStatus.NOT_SIGNED,
    rejectionReason: null,
  });

  await db
    .update(documentMetas)
    .set({
      allowDocumentRejection: true,
    })
    .where(eq(documentMetas.id, envelope.documentMeta.id));

  const allowed = await rejectDocument();
  expect(allowed.status()).toBe(200);
  expect(await getRecipient()).toMatchObject({
    signingStatus: SigningStatus.REJECTED,
    rejectionReason: reason,
  });
});
