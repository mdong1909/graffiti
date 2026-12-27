import { SIGNATURE_DISCLOSURE_VERSION } from "@graffiti/shared/constants/signature-disclosure.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  DocumentStatus,
  FieldType,
  SigningStatus,
  EstateMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { createRecipientAuthOptions } from "@graffiti/shared/utils/document-auth.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { envelopes, recipients } from "../../../../db/schema/index";
import { seedPendingDocumentWithFullFields } from "../../../../db/seed/documents";
import { seedTeamMember } from "../../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { POST as sendAccessCode } from "../../../../routes/api/sign/[token]/access-auth-email";
import { POST as complete } from "../../../../routes/api/sign/[token]/complete";
import { POST as confirmChallenge } from "../../../../routes/api/sign/[token]/confirm/challenge";
import { POST as confirm } from "../../../../routes/api/sign/[token]/confirm/index";
import { POST as signField } from "../../../../routes/api/sign/[token]/field";
import { GET as findItems } from "../../../../routes/api/sign/[token]/items";
import { POST as reject } from "../../../../routes/api/sign/[token]/reject";
import { GET as findStatus } from "../../../../routes/api/sign/[token]/status";
import { callRouteAs } from "../../../server/call-route-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const ROUTES = {
  "access-auth-email": sendAccessCode,
  complete,
  confirm,
  "confirm/challenge": confirmChallenge,
  field: signField,
  reject,
};

const post = async (
  token: string,
  action: keyof typeof ROUTES,
  body: unknown = {},
  { userId = null, origin = "http://localhost" }: { userId?: number | null; origin?: string } = {},
) =>
  await callRouteAs(
    userId,
    { pattern: `/api/sign/:token/${action}`, route: ROUTES[action] },
    `/api/sign/${token}/${action}`,
    {
      method: "POST",
      headers: {
        origin,
        "content-type": "application/json",
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    },
  );

const getStatus = async (token: string, userId: number | null = null) =>
  await callRouteAs(
    userId,
    { pattern: "/api/sign/:token/status", route: findStatus },
    `/api/sign/${token}/status`,
  );

const getItems = async (token: string, envelopeId: string, userId: number | null = null) =>
  await callRouteAs(
    userId,
    { pattern: "/api/sign/:token/items", route: findItems },
    `/api/sign/${token}/items?envelopeId=${envelopeId}`,
  );

const refusalOf = async (response: Response) => AppError.parseFromJSON(await response.json())?.code;

const signatureOn = (fieldId: string) => ({
  fieldId,
  fieldValue: {
    type: FieldType.SIGNATURE,
    value: "Signature",
  },
});

/** A document sent to two people, each with a signature field. */
const seedSentDocument = async () => {
  const { user: owner, team } = await seedUser();
  const { document, recipients: signers } = await seedPendingDocumentWithFullFields({
    owner,
    estateId: team.id,
    recipients: [seedTestEmail(), seedTestEmail()],
    fields: [FieldType.SIGNATURE],
  });
  const [first, second] = signers.map(({ id, token, fields: [field] }) => ({
    id,
    token,
    fieldId: field.id,
  }));

  return { team, envelopeId: document.id, first, second };
};

const findRecipient = async (id: number) =>
  assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, id),
      with: {
        fields: true,
      },
    }),
    "recipient",
  );

const isFilled = async (recipientId: number) =>
  (await findRecipient(recipientId)).fields.some(({ inserted }) => inserted);

describe("the routes behind a signing link", () => {
  it("let a recipient sign, complete and read the status and files with their token", async () => {
    const { envelopeId, first } = await seedSentDocument();

    const signed = await post(first.token, "field", signatureOn(first.fieldId));

    expect(signed.status).toBe(200);
    expect(signed.headers.get("x-ratelimit-limit")).toBe("100");
    expect(await isFilled(first.id)).toBe(true);

    const completed = await post(first.token, "complete", {
      envelopeId,
      agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
    });

    expect(await completed.json()).toEqual({ status: "SIGNED" });
    expect((await findRecipient(first.id)).signingStatus).toBe(SigningStatus.SIGNED);
    expect(await (await getStatus(first.token)).json()).toEqual({ status: "PENDING" });
    expect(await (await getItems(first.token, envelopeId)).json()).toEqual({
      data: [expect.objectContaining({ envelopeId })],
    });
  });

  it("let a recipient reject with their reason", async () => {
    const { envelopeId, first } = await seedSentDocument();

    const rejected = await post(first.token, "reject", {
      envelopeId,
      reason: "Incorrect payment terms",
    });

    expect(rejected.status).toBe(200);
    expect(await findRecipient(first.id)).toMatchObject({
      signingStatus: SigningStatus.REJECTED,
      rejectionReason: "Incorrect payment terms",
    });
  });

  it("answer a token nobody has with nothing, and change nothing", async () => {
    const { envelopeId, first } = await seedSentDocument();
    const wrongToken = "not-a-recipient-token";

    const answers = [
      await post(wrongToken, "field", signatureOn(first.fieldId)),
      await post(wrongToken, "complete", {
        envelopeId,
        agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
      }),
      await getStatus(wrongToken),
      await getItems(wrongToken, envelopeId),
    ];

    expect(answers.map(({ status }) => status)).toEqual([404, 404, 404, 404]);
    expect(await isFilled(first.id)).toBe(false);
  });

  it("refuse another recipient's field", async () => {
    const { first, second } = await seedSentDocument();

    expect((await post(first.token, "field", signatureOn(second.fieldId))).status).toBe(404);
    expect(await isFilled(second.id)).toBe(false);
  });

  it.each([DocumentStatus.COMPLETED, DocumentStatus.REJECTED, DocumentStatus.CANCELLED])(
    "take no more signatures once the document is %s",
    async (status) => {
      const { envelopeId, first } = await seedSentDocument();

      await db
        .update(envelopes)
        .set({
          status,
        })
        .where(eq(envelopes.id, envelopeId));

      expect(await refusalOf(await post(first.token, "field", signatureOn(first.fieldId)))).toBe(
        AppErrorCode.INVALID_REQUEST,
      );
      expect(await isFilled(first.id)).toBe(false);
    },
  );

  it("don't complete without the code a recipient is asked for, nor send one to anyone else", async () => {
    const { envelopeId, first } = await seedSentDocument();

    await post(first.token, "field", signatureOn(first.fieldId));

    expect(await refusalOf(await post(first.token, "access-auth-email"))).toBe(
      AppErrorCode.INVALID_REQUEST,
    );

    await db
      .update(recipients)
      .set({
        authOptions: createRecipientAuthOptions({
          accessAuth: ["TWO_FACTOR_AUTH"],
        }),
      })
      .where(eq(recipients.id, first.id));

    const completed = await post(first.token, "complete", {
      envelopeId,
      agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
    });

    expect(completed.ok).toBe(false);
    expect((await findRecipient(first.id)).signingStatus).toBe(SigningStatus.NOT_SIGNED);
  });

  it("refuse a malformed body, and a post from another site", async () => {
    const { first } = await seedSentDocument();

    expect(await refusalOf(await post(first.token, "field", '{"fieldId":'))).toBe(
      AppErrorCode.INVALID_BODY,
    );

    const crossSite = await post(first.token, "field", signatureOn(first.fieldId), {
      origin: "https://evil.example.net",
    });

    expect(crossSite.status).toBe(403);
    expect(await isFilled(first.id)).toBe(false);
  });

  it("all refuse a member's link to anyone not signed in as them", async () => {
    const { user: outsider } = await seedUser();
    const { team, envelopeId, first } = await seedSentDocument();
    const member = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

    await db
      .update(recipients)
      .set({
        email: member.email,
      })
      .where(eq(recipients.id, first.id));

    for (const { userId, code } of [
      { userId: null, code: "SIGNER_SIGN_IN_REQUIRED" },
      { userId: outsider.id, code: "SIGNER_WRONG_ACCOUNT" },
    ]) {
      const answers = [
        await post(first.token, "field", signatureOn(first.fieldId), { userId }),
        await post(
          first.token,
          "complete",
          { envelopeId, agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION },
          { userId },
        ),
        await post(first.token, "reject", { envelopeId, reason: "No" }, { userId }),
        await post(first.token, "confirm", { type: "PASSWORD", password: "password" }, { userId }),
        await post(first.token, "confirm/challenge", {}, { userId }),
        await getItems(first.token, envelopeId, userId),
        await getStatus(first.token, userId),
      ];

      expect(await Promise.all(answers.map(refusalOf))).toEqual(answers.map(() => code));
    }

    expect((await findRecipient(first.id)).signingStatus).toBe(SigningStatus.NOT_SIGNED);
    expect(await isFilled(first.id)).toBe(false);
  });
});
