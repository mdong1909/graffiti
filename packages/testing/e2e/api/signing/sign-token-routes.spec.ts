import { db } from "@db/client";
import { envelopes, fields, recipients } from "@db/schema/index";
import { seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus, FieldType, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { createRecipientAuthOptions } from "@graffiti/shared/utils/document-auth.ts";
import { eq } from "drizzle-orm";

import { getAppUrl } from "../../fixtures/app-url";
import { getSignRoute, postSignRoute, readSignRouteError } from "../../fixtures/signing";
import { expect, test } from "../../fixtures/test";

const seedTwoSignerDocument = async () => {
  const { user, team } = await seedUser();
  const { user: firstSigner } = await seedUser();
  const { user: secondSigner } = await seedUser();

  const { document, recipients: seededRecipients } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [firstSigner, secondSigner],
    fields: [FieldType.SIGNATURE],
  });

  const [first, second] = seededRecipients;

  return {
    envelopeId: document.id,
    first: {
      id: first.id,
      token: first.token,
      fieldId: first.fields[0].id,
    },
    second: {
      id: second.id,
      token: second.token,
      fieldId: second.fields[0].id,
    },
  };
};

const signatureValue = {
  type: FieldType.SIGNATURE,
  value: "Signature",
};

const findField = async (fieldId: string) =>
  assertFound(
    await db.query.fields.findFirst({
      where: eq(fields.id, fieldId),
    }),
    "field",
  );

const findRecipient = async (recipientId: number) =>
  assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, recipientId),
    }),
    "recipient",
  );

test.describe("recipient signing token routes", () => {
  test("a recipient signs, completes and reads the status, items and attachments with their token", async ({
    request,
  }) => {
    const { envelopeId, first } = await seedTwoSignerDocument();

    const signResponse = await postSignRoute(request, first.token, "field", {
      fieldId: first.fieldId,
      fieldValue: signatureValue,
    });

    expect(signResponse.status()).toBe(200);
    expect(signResponse.headers()["x-ratelimit-limit"]).toBe("100");
    expect((await findField(first.fieldId)).inserted).toBe(true);

    const completeResponse = await postSignRoute(request, first.token, "complete", {
      envelopeId,
    });

    expect(await completeResponse.json()).toEqual({
      status: "SIGNED",
    });
    expect((await findRecipient(first.id)).signingStatus).toBe(SigningStatus.SIGNED);

    const statusResponse = await getSignRoute(request, first.token, "status");

    expect(await statusResponse.json()).toEqual({
      status: "PENDING",
    });

    const itemsResponse = await getSignRoute(request, first.token, "items", {
      envelopeId,
    });

    expect((await itemsResponse.json()).data).toEqual([
      expect.objectContaining({
        envelopeId,
      }),
    ]);

    const attachmentsResponse = await getSignRoute(request, first.token, "attachments", {
      envelopeId,
    });

    expect(await attachmentsResponse.json()).toEqual({
      data: [],
    });
  });

  test("a recipient rejects the document with their token", async ({ request }) => {
    const { envelopeId, first } = await seedTwoSignerDocument();

    const response = await postSignRoute(request, first.token, "reject", {
      envelopeId,
      reason: "Incorrect payment terms",
    });

    expect(response.status()).toBe(200);
    expect(await findRecipient(first.id)).toMatchObject({
      signingStatus: SigningStatus.REJECTED,
      rejectionReason: "Incorrect payment terms",
    });
  });

  test("a wrong token reads and changes nothing", async ({ request }) => {
    const { envelopeId, first } = await seedTwoSignerDocument();

    const wrongToken = "not-a-recipient-token";

    const signResponse = await postSignRoute(request, wrongToken, "field", {
      fieldId: first.fieldId,
      fieldValue: signatureValue,
    });

    expect(signResponse.status()).toBe(404);
    expect((await findField(first.fieldId)).inserted).toBe(false);

    const completeResponse = await postSignRoute(request, wrongToken, "complete", {
      envelopeId,
    });

    expect((await readSignRouteError(completeResponse))?.code).toBe(AppErrorCode.NOT_FOUND);

    expect((await getSignRoute(request, wrongToken, "status")).status()).toBe(404);
    expect((await getSignRoute(request, wrongToken, "items", { envelopeId })).status()).toBe(404);
    expect((await getSignRoute(request, wrongToken, "attachments", { envelopeId })).status()).toBe(
      404,
    );
  });

  test("a recipient cannot sign another recipient's field", async ({ request }) => {
    const { first, second } = await seedTwoSignerDocument();

    const response = await postSignRoute(request, first.token, "field", {
      fieldId: second.fieldId,
      fieldValue: signatureValue,
    });

    expect(response.status()).toBe(404);
    expect((await findField(second.fieldId)).inserted).toBe(false);
  });

  test("a completed or rejected document takes no more signatures", async ({ request }) => {
    const completed = await seedTwoSignerDocument();

    await db
      .update(envelopes)
      .set({
        status: DocumentStatus.COMPLETED,
      })
      .where(eq(envelopes.id, completed.envelopeId));

    const onCompleted = await postSignRoute(request, completed.first.token, "field", {
      fieldId: completed.first.fieldId,
      fieldValue: signatureValue,
    });

    expect((await readSignRouteError(onCompleted))?.code).toBe(AppErrorCode.INVALID_REQUEST);
    expect((await findField(completed.first.fieldId)).inserted).toBe(false);
    expect(await (await getSignRoute(request, completed.first.token, "status")).json()).toEqual({
      status: "COMPLETED",
    });

    const rejected = await seedTwoSignerDocument();

    await db
      .update(envelopes)
      .set({
        status: DocumentStatus.REJECTED,
      })
      .where(eq(envelopes.id, rejected.envelopeId));

    const onRejected = await postSignRoute(request, rejected.second.token, "field", {
      fieldId: rejected.second.fieldId,
      fieldValue: signatureValue,
    });

    expect((await readSignRouteError(onRejected))?.code).toBe(AppErrorCode.INVALID_REQUEST);
    expect((await findField(rejected.second.fieldId)).inserted).toBe(false);
  });

  test("completing needs the access auth the recipient must pass", async ({ request }) => {
    const { envelopeId, first } = await seedTwoSignerDocument();

    await postSignRoute(request, first.token, "field", {
      fieldId: first.fieldId,
      fieldValue: signatureValue,
    });

    // The email code is only offered to a recipient whose access auth asks for two-factor auth.
    const emailBefore = await postSignRoute(request, first.token, "access-auth-email");

    expect((await readSignRouteError(emailBefore))?.code).toBe(AppErrorCode.INVALID_REQUEST);

    await db
      .update(recipients)
      .set({
        authOptions: createRecipientAuthOptions({
          accessAuth: ["TWO_FACTOR_AUTH"],
          actionAuth: [],
        }),
      })
      .where(eq(recipients.id, first.id));

    const response = await postSignRoute(request, first.token, "complete", {
      envelopeId,
    });

    expect(response.ok()).toBe(false);
    expect((await findRecipient(first.id)).signingStatus).toBe(SigningStatus.NOT_SIGNED);
  });

  test("a malformed body is refused, and so is a post from another site", async ({ request }) => {
    const { first } = await seedTwoSignerDocument();

    const malformed = await request.post(`${getAppUrl()}/api/sign/${first.token}/field`, {
      headers: {
        Origin: new URL(getAppUrl()).origin,
        "content-type": "application/json",
      },
      data: '{"fieldId":',
    });

    expect((await readSignRouteError(malformed))?.code).toBe(AppErrorCode.INVALID_BODY);

    const crossSite = await request.post(`${getAppUrl()}/api/sign/${first.token}/field`, {
      headers: {
        Origin: "https://evil.example.net",
      },
      data: {
        fieldId: first.fieldId,
        fieldValue: signatureValue,
      },
    });

    expect(crossSite.status()).toBe(403);
    expect((await findField(first.fieldId)).inserted).toBe(false);
  });
});
