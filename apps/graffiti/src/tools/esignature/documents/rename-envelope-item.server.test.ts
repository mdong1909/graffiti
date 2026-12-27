import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { envelopeItems } from "../../../../db/schema/index";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import { seedEditorDocument } from "../testing/editor-document.server";
import type { EditorDocument } from "../testing/editor-document.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const findTitle = async (envelopeId: string) => {
  const item = await db.query.envelopeItems.findFirst({
    where: eq(envelopeItems.envelopeId, envelopeId),
  });

  return item?.title;
};

const rename = async (
  { owner, team, envelopeId }: EditorDocument,
  envelopeItemId: string,
  title: string,
) =>
  await callFateAs(owner.id, {
    kind: "mutation",
    name: "envelope.renameItem",
    input: {
      estateId: team.id,
      envelopeId,
      envelopeItemId,
      title,
    },
    select: ["id"],
  });

describe("envelope.renameItem", () => {
  it("renames a draft's PDF", async () => {
    const document = await seedEditorDocument();

    expect(await rename(document, document.item.id, "Renamed")).toMatchObject({ ok: true });
    expect(await findTitle(document.envelopeId)).toBe("Renamed");
  });

  it("refuses to rename the PDF of another document", async () => {
    const own = await seedEditorDocument();
    const other = await seedEditorDocument();

    expect(refusalCodeOf(await rename(own, other.item.id, "Taken over"))).toBe("NOT_FOUND");
    expect(await findTitle(other.envelopeId)).toBe(other.item.title);
  });
});
