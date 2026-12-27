import {
  DocumentSigningOrder,
  DocumentStatus,
  FieldType,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { documentMetas, envelopes, fields, recipients } from "../../../../db/schema/index";
import { seedPendingDocumentWithFullFields } from "../../../../db/seed/documents";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import { openPageAs } from "../../../server/open-page-as";
import { completeSigning, signField } from "../testing/editor-document.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
let startedJobs: ReturnType<typeof runJobsInProcess>["startedJobs"];

beforeAll(async () => {
  testDb = await createTestDb();
  ({ startedJobs } = runJobsInProcess({ hold: ["internal.seal-document"] }));
});

afterAll(async () => {
  await testDb.dispose();
});

type SeededRecipient = Partial<typeof recipients.$inferInsert>;

/** Someone who only gets a copy is stored as signed from the start. */
const CC = {
  role: RecipientRole.CC,
  signingStatus: SigningStatus.SIGNED,
  sendStatus: SendStatus.SENT,
};

const seedSentDocument = async (
  people: Array<SeededRecipient>,
  {
    signingOrder = DocumentSigningOrder.SEQUENTIAL,
    fieldTypes = [],
    email = seedTestEmail,
  }: {
    signingOrder?: DocumentSigningOrder;
    fieldTypes?: Array<FieldType>;
    email?: () => string;
  } = {},
) => {
  const { user: owner, team } = await seedUser();
  const { document } = await seedPendingDocumentWithFullFields({
    owner,
    estateId: team.id,
    recipients: people.map(() => email()),
    recipientsCreateOptions: people,
    fields: fieldTypes,
  });

  await db
    .update(documentMetas)
    .set({
      signingOrder,
    })
    .where(eq(documentMetas.id, document.documentMetaId));

  const signers = await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, document.id),
    orderBy: asc(recipients.id),
    with: {
      fields: true,
    },
  });

  const openLink = async (index: number, page = "") => {
    const response = await openPageAs(null, `/sign/${signers[index].token}${page}`);

    return {
      goesTo: response.headers.get("location")?.replace(signers[index].token, ":token") ?? null,
      body: await response.text(),
    };
  };

  return {
    document,
    signers,
    openLink,
    isWaiting: async (index: number) => (await openLink(index)).goesTo === "/sign/:token/waiting",
    complete: async (index: number) => await completeSigning(signers[index].token, document.id),
    isSealing: () =>
      startedJobs.some(
        ({ name, payload }) =>
          name === "internal.seal-document" && JSON.stringify(payload).includes(document.id),
      ),
  };
};

const fillText = async (token: string, fieldId: string) =>
  await signField(token, fieldId, { type: FieldType.TEXT, value: "Acme Inc" });

const closeDocument = async (envelopeId: string, status: DocumentStatus) =>
  await db
    .update(envelopes)
    .set({
      status,
    })
    .where(eq(envelopes.id, envelopeId));

describe("signing in order", () => {
  it("lets a step's members sign in any order, and keeps later steps waiting until all have", async () => {
    const { complete, isWaiting, isSealing } = await seedSentDocument([
      { signingOrder: 1 },
      { signingOrder: 2 },
      { signingOrder: 2 },
      { signingOrder: 3 },
    ]);

    expect(await Promise.all([0, 1, 2, 3].map(isWaiting))).toEqual([false, true, true, true]);
    await expect(complete(2)).rejects.toMatchObject({ code: "RECIPIENT_OUT_OF_TURN" });

    await complete(0);
    expect(await Promise.all([1, 2, 3].map(isWaiting))).toEqual([false, false, true]);

    await complete(2);
    expect(await Promise.all([1, 3].map(isWaiting))).toEqual([false, true]);
    await expect(complete(3)).rejects.toMatchObject({ code: "RECIPIENT_OUT_OF_TURN" });

    await complete(1);
    expect(await isWaiting(3)).toBe(false);
    expect(isSealing()).toBe(false);

    await complete(3);
    expect(isSealing()).toBe(true);
  });

  it("never waits for someone who only gets a copy, between the signers or after them", async () => {
    const { complete, isWaiting, isSealing } = await seedSentDocument([
      { signingOrder: 1 },
      { signingOrder: 2, ...CC },
      { signingOrder: 3 },
      { signingOrder: 4, ...CC },
    ]);

    await complete(0);
    expect(await isWaiting(2)).toBe(false);

    await complete(2);
    expect(isSealing()).toBe(true);
  });
});

describe("signing in parallel", () => {
  it("lets the last person sign first, and seals once everyone has", async () => {
    const { complete, isWaiting, isSealing } = await seedSentDocument(
      [{ signingOrder: 1 }, { signingOrder: 2 }],
      { signingOrder: DocumentSigningOrder.PARALLEL },
    );

    expect(await Promise.all([0, 1].map(isWaiting))).toEqual([false, false]);

    await complete(1);
    expect(isSealing()).toBe(false);

    await complete(0);
    expect(isSealing()).toBe(true);
  });

  it("keeps two people with one email apart, each filling only their own fields", async () => {
    const { signers, complete, isSealing } = await seedSentDocument([{}, {}], {
      signingOrder: DocumentSigningOrder.PARALLEL,
      fieldTypes: [FieldType.TEXT],
      email: () => "shared@test.graffiti.test",
    });
    const [first, second] = signers;

    await expect(fillText(first.token, second.fields[0].id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await fillText(first.token, first.fields[0].id);
    await complete(0);

    const filled = await db.query.fields.findMany({
      where: eq(fields.envelopeId, first.envelopeId),
      columns: {
        recipientId: true,
        inserted: true,
      },
    });

    expect(new Map(filled.map((field) => [field.recipientId, field.inserted]))).toEqual(
      new Map([
        [first.id, true],
        [second.id, false],
      ]),
    );
    expect(isSealing()).toBe(false);

    await complete(1);
    expect(isSealing()).toBe(true);
  });
});

describe("a signing link opened again", () => {
  it("brings back the person's own signature and nobody else's", async () => {
    const { signers, openLink } = await seedSentDocument([{}, {}], {
      signingOrder: DocumentSigningOrder.PARALLEL,
      fieldTypes: [FieldType.TEXT, FieldType.SIGNATURE],
    });
    const signature = signers[0].fields.find(({ type }) => type === FieldType.SIGNATURE);

    await signField(signers[0].token, signature?.id ?? "", {
      type: FieldType.SIGNATURE,
      value: "Ann Example",
    });

    expect(JSON.parse((await openLink(0)).body)).toMatchObject({
      payload: {
        envelopeForSigning: {
          recipientSignature: {
            signatureImageAsBase64: null,
            typedSignature: "Ann Example",
          },
        },
      },
    });
    expect(JSON.parse((await openLink(1)).body)).toMatchObject({
      payload: {
        envelopeForSigning: {
          recipientSignature: null,
        },
      },
    });
  });
});

describe("the link to a closed document", () => {
  it("says it was cancelled to everyone, whether or not they had signed or were waiting", async () => {
    const { document, openLink } = await seedSentDocument([
      { signingOrder: 1, signingStatus: SigningStatus.SIGNED },
      { signingOrder: 2 },
      { signingOrder: 3 },
    ]);

    await closeDocument(document.id, DocumentStatus.CANCELLED);

    for (const index of [0, 1, 2]) {
      const { goesTo, body } = await openLink(index);

      expect(goesTo).toBeNull();
      expect(JSON.parse(body)).toEqual({
        isSenderDisabled: false,
        payload: {
          isDocumentAccessValid: true,
          cancelledTitle: document.title,
        },
      });
    }

    expect((await openLink(2, "/waiting")).goesTo).toBe("/sign/:token");
    expect(JSON.parse((await openLink(0, "/complete")).body)).toMatchObject({
      signingStatus: "CANCELLED",
    });
  });

  it("says others are waited for only while someone is left to sign", async () => {
    const { complete, openLink } = await seedSentDocument([{}, {}], {
      signingOrder: DocumentSigningOrder.PARALLEL,
    });

    await complete(0);
    expect(JSON.parse((await openLink(0, "/complete")).body)).toMatchObject({
      signingStatus: "PENDING",
    });

    await complete(1);
    expect(JSON.parse((await openLink(1, "/complete")).body)).toMatchObject({
      signingStatus: "PROCESSING",
    });
  });

  it("sends the page after signing only what it shows", async () => {
    const { document, signers, complete, openLink } = await seedSentDocument([{}, {}], {
      signingOrder: DocumentSigningOrder.PARALLEL,
    });

    await complete(0);

    expect(JSON.parse((await openLink(0, "/complete")).body)).toEqual({
      isDocumentAccessValid: true,
      token: signers[0].token,
      title: document.title,
      envelopeItem: {
        id: expect.any(String),
        envelopeId: document.id,
        title: expect.any(String),
      },
      signingStatus: "PENDING",
    });
  });

  it("still says the PDF is being made when it was cancelled after the last signature", async () => {
    const { document, openLink } = await seedSentDocument([
      { signingStatus: SigningStatus.SIGNED },
      { signingStatus: SigningStatus.SIGNED },
    ]);

    await closeDocument(document.id, DocumentStatus.CANCELLED);

    expect(JSON.parse((await openLink(0, "/complete")).body)).toMatchObject({
      signingStatus: "PROCESSING",
    });
  });

  it("tells only the person who rejected it that they did", async () => {
    const { document, openLink } = await seedSentDocument(
      [{ signingStatus: SigningStatus.REJECTED }, {}],
      { signingOrder: DocumentSigningOrder.PARALLEL },
    );

    expect(JSON.parse((await openLink(1, "/complete")).body)).toMatchObject({
      signingStatus: "REJECTED",
    });
    await closeDocument(document.id, DocumentStatus.REJECTED);

    for (const index of [0, 1]) {
      expect((await openLink(index)).goesTo).toBe("/sign/:token/rejected");
      expect(JSON.parse((await openLink(index, "/rejected")).body)).toMatchObject({
        hasRejected: index === 0,
      });
    }
  });
});
