import { EnvelopeContentType } from "@graffiti/shared/types/envelope-content-meta.ts";
import { and, asc, eq, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { documentAuditLogs, envelopeContents } from "../../../../db/schema/index";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs } from "../../../server/fate/call-fate-as";
import { addEnvelopeItem, seedEditorDocument } from "../testing/editor-document.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const textMeta = (overrides: { text?: string; positionX?: number; positionY?: number } = {}) => ({
  type: EnvelopeContentType.TEXT,
  page: 1,
  positionX: 10,
  positionY: 10,
  width: 20,
  height: 6,
  text: "Approved",
  ...overrides,
});

type ContentInput = {
  id?: string;
  envelopeItemId?: string;
  contentMeta: ReturnType<typeof textMeta>;
};

const findContents = async (envelopeId: string) =>
  await db.query.envelopeContents.findMany({
    where: eq(envelopeContents.envelopeId, envelopeId),
  });

const findContentLogs = async (envelopeId: string) =>
  await db.query.documentAuditLogs.findMany({
    where: and(
      eq(documentAuditLogs.envelopeId, envelopeId),
      like(documentAuditLogs.type, "CONTENT_%"),
    ),
    columns: {
      type: true,
      data: true,
    },
    orderBy: asc(documentAuditLogs.createdAt),
  });

const seedDocument = async () => {
  const { owner, team, envelopeId, item } = await seedEditorDocument();

  return {
    envelopeId,
    itemId: item.id,
    save: async (contents: Array<ContentInput>) =>
      await callFateAs(owner.id, {
        kind: "mutation",
        name: "envelope.setContents",
        input: {
          teamId: team.id,
          envelopeId,
          contents: contents.map((content) => ({
            envelopeItemId: item.id,
            dataContentId: null,
            ...content,
          })),
        },
        select: ["id"],
      }),
  };
};

const seedDocumentWithContent = async () => {
  const document = await seedDocument();

  expect(await document.save([{ contentMeta: textMeta() }])).toMatchObject({ ok: true });

  const [content] = await findContents(document.envelopeId);

  return { ...document, content: assertFound(content, "content") };
};

describe("envelope.setContents", () => {
  it("logs a created content", async () => {
    const { envelopeId, itemId, content } = await seedDocumentWithContent();

    expect(await findContentLogs(envelopeId)).toMatchObject([
      {
        type: "CONTENT_CREATED",
        data: {
          contentId: content.id,
          contentType: "text",
          envelopeItemId: itemId,
          contentMeta: content.contentMeta,
          dataContentId: null,
        },
      },
    ]);
  });

  it("logs a moved content with its old and new position", async () => {
    const { envelopeId, save, content } = await seedDocumentWithContent();

    expect(
      await save([{ id: content.id, contentMeta: textMeta({ positionX: 55 }) }]),
    ).toMatchObject({ ok: true });
    expect(await findContentLogs(envelopeId)).toMatchObject([
      { type: "CONTENT_CREATED" },
      {
        type: "CONTENT_UPDATED",
        data: {
          contentId: content.id,
          changes: [{ type: "PROPERTY", key: "positionX", from: 10, to: 55 }],
        },
      },
    ]);
  });

  it("logs nothing for a save that changed nothing", async () => {
    const { envelopeId, save, content } = await seedDocumentWithContent();

    expect(await save([{ id: content.id, contentMeta: textMeta() }])).toMatchObject({ ok: true });
    expect(await findContentLogs(envelopeId)).toMatchObject([{ type: "CONTENT_CREATED" }]);
  });

  it("logs a removed content as deleted", async () => {
    const { envelopeId, itemId, save, content } = await seedDocumentWithContent();

    expect(await save([])).toMatchObject({ ok: true });
    expect(await findContents(envelopeId)).toEqual([]);
    expect(await findContentLogs(envelopeId)).toMatchObject([
      { type: "CONTENT_CREATED" },
      {
        type: "CONTENT_DELETED",
        data: { contentId: content.id, contentType: "text", envelopeItemId: itemId },
      },
    ]);
  });

  // The audit log doesn't cover the file a content is on, so a move is refused rather than left unrecorded.
  it("refuses to move a content to another file", async () => {
    const { envelopeId, save, content } = await seedDocumentWithContent();
    const secondItem = await addEnvelopeItem(envelopeId, 2);

    expect(
      await save([{ id: content.id, envelopeItemId: secondItem.id, contentMeta: textMeta() }]),
    ).toMatchObject({ ok: false });
    expect(await findContents(envelopeId)).toEqual([content]);
    expect(await findContentLogs(envelopeId)).toMatchObject([{ type: "CONTENT_CREATED" }]);
  });

  it("refuses a content listed twice", async () => {
    const { envelopeId, save, content } = await seedDocumentWithContent();

    const result = await save([
      { id: content.id, contentMeta: textMeta({ text: "First edit" }) },
      { id: content.id, contentMeta: textMeta({ text: "Second edit" }) },
    ]);

    expect(result).toMatchObject({
      ok: false,
      error: { issues: [{ message: "Content IDs must be unique, no duplicate values allowed" }] },
    });
    expect(await findContents(envelopeId)).toEqual([content]);
  });

  it("creates several new contents in one save", async () => {
    const { envelopeId, save } = await seedDocument();

    expect(
      await save([10, 30, 50].map((positionY) => ({ contentMeta: textMeta({ positionY }) }))),
    ).toMatchObject({ ok: true });
    expect(await findContents(envelopeId)).toHaveLength(3);
  });
});
