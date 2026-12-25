import { hashBytes } from "@graffiti/server/crypto/hash-bytes.ts";
import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { DocumentStatus, FileVersionKind, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../../db/client";
import { documentAuditLogs, envelopes, files, fileVersions } from "../../../../db/schema/index";
import { seedTeamMember } from "../../../../db/seed/teams";
import { seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";
import { seedEditorDocument, signatureAt } from "../testing/editor-document.server";
import type { EditorDocument } from "../testing/editor-document.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();

  setStorageProvider({
    uploadFile: async ({ name }) => ({ key: name }),
    getFile: async (key) => bytesAt(key),
    deleteFile: async () => undefined,
  });
});

afterAll(async () => {
  await testDb.dispose();
});

/** What the stand-in storage holds under a key. */
const bytesAt = (key: string) => new TextEncoder().encode(key);

const EVERYTHING = {
  includeRecipients: true,
  includeFields: true,
};

const duplicate = async (
  userId: number,
  { team, envelopeId }: Pick<EditorDocument, "team" | "envelopeId">,
  include = EVERYTHING,
) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelope.duplicate",
    input: {
      teamId: team.id,
      envelopeId,
      ...include,
    },
    select: ["envelopeId"],
  });

const readEnvelope = async (envelopeId: string) =>
  assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
      with: {
        recipients: true,
        fields: true,
        envelopeItems: {
          with: {
            documentData: true,
          },
        },
      },
    }),
    "envelope",
  );

const readCopy = async (result: Awaited<ReturnType<typeof duplicate>>) => {
  if (!result.ok) {
    throw new Error("The document was not duplicated");
  }

  const { envelopeId } = z.object({ envelopeId: z.string() }).parse(result.data);

  return await readEnvelope(envelopeId);
};

const findUpload = async (fileId: string) =>
  assertFound(
    await db.query.fileVersions.findFirst({
      where: eq(fileVersions.fileId, fileId),
    }),
    "file version",
  );

describe("envelope.duplicate", () => {
  it.each(Object.values(DocumentStatus))(
    "starts a draft from a %s document, on a file of its own",
    async (status) => {
      const document = await seedEditorDocument([[signatureAt(5)], [signatureAt(15)]]);

      await db.update(envelopes).set({ status }).where(eq(envelopes.id, document.envelopeId));

      const source = await readEnvelope(document.envelopeId);
      const copy = await readCopy(await duplicate(document.owner.id, document));

      expect(copy).toMatchObject({
        status: DocumentStatus.DRAFT,
        title: `${source.title} (copy)`,
      });
      expect(copy.recipients.map(({ email }) => email).toSorted()).toEqual(
        source.recipients.map(({ email }) => email).toSorted(),
      );
      expect(copy.fields).toHaveLength(2);
      expect(copy.envelopeItems).toHaveLength(1);

      const [item] = copy.envelopeItems;
      const [original] = source.envelopeItems;

      expect(item.fileId).not.toBe(original.fileId);
      expect(item.documentData.data).toBe(original.documentData.initialData);
      expect(await findUpload(item.fileId)).toMatchObject({
        kind: FileVersionKind.UPLOADED,
        storageKey: (await findUpload(original.fileId)).storageKey,
      });

      const created = await db.query.documentAuditLogs.findFirst({
        where: and(
          eq(documentAuditLogs.envelopeId, copy.id),
          eq(documentAuditLogs.type, "DOCUMENT_CREATED"),
        ),
      });

      expect(created).toMatchObject({
        data: {
          sha256: hashBytes(bytesAt((await findUpload(original.fileId)).storageKey)),
        },
      });
    },
  );

  it("leaves out the people, or only their fields", async () => {
    const document = await seedEditorDocument();
    const { owner } = document;

    const withoutPeople = await readCopy(
      await duplicate(owner.id, document, { ...EVERYTHING, includeRecipients: false }),
    );
    const withoutFields = await readCopy(
      await duplicate(owner.id, document, { ...EVERYTHING, includeFields: false }),
    );

    expect([withoutPeople.recipients.length, withoutPeople.fields.length]).toEqual([0, 0]);
    expect([withoutFields.recipients.length, withoutFields.fields.length]).toEqual([1, 0]);
  });

  it("refuses a council member and another estate's agent, and adds nothing", async () => {
    const document = await seedEditorDocument();
    const council = await seedTeamMember({
      teamId: document.team.id,
      role: TeamMemberRole.COUNCIL,
    });
    const other = await seedUser();
    const before = await db.$count(files);

    for (const result of [
      await duplicate(council.id, document),
      await duplicate(other.user.id, document),
      await duplicate(other.user.id, { ...document, team: other.team }),
    ]) {
      expect(refusalCodeOf(result)).toBeTruthy();
    }

    expect(await db.$count(files)).toBe(before);
  });
});
