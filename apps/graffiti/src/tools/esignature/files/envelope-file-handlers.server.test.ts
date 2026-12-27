import { createHash } from "node:crypto";

import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { prefixedId } from "@graffiti/shared/id.ts";
import { DocumentStatus, EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import type { User } from "@graffiti/shared/records/rows.ts";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import type { Context } from "hono";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { envelopeItems, envelopes, recipients } from "../../../../db/schema/index";
import { seedCompletedDocument, seedPendingDocument } from "../../../../db/seed/documents";
import { seedTeamMember } from "../../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, runSignedInAs } from "../../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import { endMemberships } from "../../../server/team/end-memberships";
import {
  handleSessionEnvelopeItemFile,
  handleSessionEnvelopeItemPdf,
  handleTokenEnvelopeItemFile,
  handleTokenEnvelopeItemPdf,
} from "./envelope-file-handlers.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();

  setStorageProvider({
    uploadFile: async () => ({ key: "unused" }),
    getFile: async () => new TextEncoder().encode("%PDF-stored"),
    deleteFile: async () => {},
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const METADATA = { requestMetadata: {}, source: "app", auth: "session" } as const;

type SeededFile = Awaited<ReturnType<typeof seedFile>>;

/** A finished document with a file and a QR token, sent to one person. */
const seedFile = async (
  seed: (
    owner: User,
    estateId: number,
    signers: Array<string>,
  ) => Promise<{ id: string }> = seedCompletedDocument,
) => {
  const { user, team } = await seedUser();
  const { id: envelopeId } = await seed(user, team.id, [seedTestEmail()]);
  const qrToken = prefixedId("qr");

  await db
    .update(envelopes)
    .set({
      qrToken,
    })
    .where(eq(envelopes.id, envelopeId));

  const item = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, envelopeId),
    }),
    "envelope item",
  );
  const recipient = await findRecipient(envelopeId);

  return {
    user,
    team,
    envelopeId,
    qrToken,
    token: recipient.token,
    envelopeItemId: item.id,
    documentDataId: item.documentDataId,
  };
};

const findRecipient = async (envelopeId: string) =>
  assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.envelopeId, envelopeId),
    }),
    "recipient",
  );

type Serve = (c: Context) => Promise<Response>;

const open = async (
  userId: number | null,
  serve: Serve,
  headers: Record<string, string> = {},
  path = "/",
) =>
  await runSignedInAs(userId, async () => {
    const app = new Hono().get("/", serve);

    return await app.request(path, {
      headers,
    });
  });

const memberRoutes = ({ envelopeId, envelopeItemId, documentDataId }: SeededFile) => ({
  "the file": async (c: Context) =>
    await handleSessionEnvelopeItemFile(c, {
      envelopeId,
      envelopeItemId,
      version: undefined,
      isDownload: false,
    }),
  "a download": async (c: Context) =>
    await handleSessionEnvelopeItemFile(c, {
      envelopeId,
      envelopeItemId,
      version: "original",
      isDownload: true,
    }),
  "one version of the file": async (c: Context) =>
    await handleSessionEnvelopeItemPdf(c, {
      envelopeId,
      envelopeItemId,
      documentDataId,
      version: "current",
    }),
});

const linkRoutes = ({ envelopeId, envelopeItemId, documentDataId }: SeededFile, token: string) => ({
  "the file": async (c: Context) =>
    await handleTokenEnvelopeItemFile(c, {
      token,
      envelopeItemId,
      version: undefined,
      isDownload: false,
    }),
  "a download": async (c: Context) =>
    await handleTokenEnvelopeItemFile(c, {
      token,
      envelopeItemId,
      version: "original",
      isDownload: true,
    }),
  "one version of the file": async (c: Context) =>
    await handleTokenEnvelopeItemPdf(c, {
      token,
      envelopeId,
      envelopeItemId,
      documentDataId,
      version: "current",
    }),
});

const expectNoCopyKept = (response: Response, route: string) => {
  expect(response.status, route).toBe(200);
  expect(response.headers.get("cache-control"), route).toBe("private, no-store");
  expect(response.headers.get("x-content-type-options"), route).toBe("nosniff");
};

describe("envelope file responses", () => {
  it("takes signed-out owners to the file page only for an emailed download", async () => {
    const file = await seedFile();
    const serve = (c: Context) =>
      handleSessionEnvelopeItemFile(c, {
        envelopeId: file.envelopeId,
        envelopeItemId: file.envelopeItemId,
        version: "signed",
        isDownload: true,
      });
    const response = await open(null, serve, {}, "/?from=email&file=file_1");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/files?file=file_1");
    expect((await open(null, serve)).status).toBe(401);
    expectNoCopyKept(await open(file.user.id, serve, {}, "/?from=email&file=file_1"), "owner");
  });

  it("keeps guest downloads direct and routes protected links to the signing receipt", async () => {
    const file = await seedFile();
    const serve = (c: Context) =>
      handleTokenEnvelopeItemFile(c, {
        token: file.token,
        envelopeItemId: file.envelopeItemId,
        version: "signed",
        isDownload: true,
      });
    const email = "/?from=email";
    expectNoCopyKept(await open(null, serve, {}, email), "guest");
    const member = await seedTeamMember({ estateId: file.team.id, role: EstateMemberRole.COUNCIL });
    await db
      .update(recipients)
      .set({
        userId: member.id,
        email: member.email,
      })
      .where(eq(recipients.token, file.token));
    for (const viewer of [null, file.user.id]) {
      const response = await open(viewer, serve, {}, email);
      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("/sign/" + file.token + "/complete");
      expect((await open(viewer, serve)).status).toBe(404);
    }
    expectNoCopyKept(await open(member.id, serve, {}, email), "member");
  });

  it("lets no cache keep a file opened by a member, a signing link or a QR code", async () => {
    const file = await seedFile();

    for (const [route, serve] of Object.entries(memberRoutes(file))) {
      expectNoCopyKept(await open(file.user.id, serve), `member: ${route}`);
    }

    for (const token of [file.token, file.qrToken]) {
      for (const [route, serve] of Object.entries(linkRoutes(file, token))) {
        expectNoCopyKept(await open(null, serve), `${token.slice(0, 3)}: ${route}`);
      }
    }
  });

  it("sends the whole file, never a 304, to a browser that says it has a copy", async () => {
    const file = await seedFile();
    const { data } = assertFound(
      await db.query.documentDatas.findFirst({
        where: (table, { eq: equals }) => equals(table.id, file.documentDataId),
      }),
      "document data",
    );
    const etag = createHash("sha256").update(data).digest("hex");

    for (const serve of Object.values(memberRoutes(file))) {
      expect((await open(file.user.id, serve, { "if-none-match": etag })).status).toBe(200);
      // The next person at the same computer, after a sign-out.
      expect((await open(null, serve, { "if-none-match": etag })).status).toBeGreaterThan(400);
    }
  });

  it("refuses a member's files once their membership has ended", async () => {
    runJobsInProcess();

    const file = await seedFile();
    const council = await seedTeamMember({
      estateId: file.team.id,
      role: EstateMemberRole.COUNCIL,
    });
    const { "the file": serve } = memberRoutes(file);

    expect((await open(council.id, serve)).status).toBe(200);

    await endMemberships({
      userIds: [council.id],
      endedById: file.user.id,
      requestMetadata: METADATA,
    });

    expect((await open(council.id, serve)).status).toBe(403);
  });

  it("opens nothing with the old link of a replaced signer, even in a browser that had the file", async () => {
    runJobsInProcess();

    const { user: owner, team } = await seedUser();
    const leaver = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });
    const file = await seedFile(
      async () => await seedPendingDocument(owner, team.id, [leaver.email]),
    );

    await db
      .update(recipients)
      .set({
        userId: leaver.id,
      })
      .where(eq(recipients.token, file.token));

    for (const [route, serve] of Object.entries(linkRoutes(file, file.token))) {
      expectNoCopyKept(await open(leaver.id, serve), route);
    }

    await endMemberships({
      userIds: [leaver.id],
      endedById: owner.id,
      requestMetadata: METADATA,
    });

    const before = await findRecipient(file.envelopeId);
    const replaced = await callFateAs(owner.id, {
      kind: "mutation",
      name: "envelope.replaceSigner",
      input: {
        estateId: team.id,
        envelopeId: file.envelopeId,
        recipientId: before.id,
        name: "New Signer",
        email: seedTestEmail(),
      },
      select: ["id"],
    });

    expect(replaced.ok).toBe(true);

    const { token: newToken } = await findRecipient(file.envelopeId);

    for (const [route, serve] of Object.entries(linkRoutes(file, file.token))) {
      expect((await open(null, serve)).status, route).toBe(404);
      expect((await open(leaver.id, serve)).status, route).toBe(404);
    }

    expect((await open(null, linkRoutes(file, newToken)["the file"])).status).toBe(200);
  });

  it("opens nothing with a QR token until the document is finished", async () => {
    const file = await seedFile(seedPendingDocument);

    for (const [route, serve] of Object.entries(linkRoutes(file, file.qrToken))) {
      expect((await open(null, serve)).status, route).toBe(404);
    }

    await db
      .update(envelopes)
      .set({
        status: DocumentStatus.COMPLETED,
      })
      .where(eq(envelopes.id, file.envelopeId));

    expect((await open(null, linkRoutes(file, file.qrToken)["the file"])).status).toBe(200);
  });
});
