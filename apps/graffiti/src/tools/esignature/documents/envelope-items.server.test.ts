import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { envelopeItems } from "../../../../db/schema/index";
import { seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import { addEnvelopeItem, seedEditorDocument } from "../testing/editor-document.server";
import type { EditorDocument } from "../testing/editor-document.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const findItems = async (envelopeId: string) =>
  await db.query.envelopeItems.findMany({
    where: eq(envelopeItems.envelopeId, envelopeId),
    orderBy: asc(envelopeItems.order),
    columns: {
      id: true,
      title: true,
      order: true,
    },
  });

const updateItems = async (
  { owner, team, envelopeId }: EditorDocument,
  data: Array<{ envelopeItemId: string; title?: string; order?: number }>,
) =>
  await callFateAs(owner.id, {
    kind: "mutation",
    name: "envelope.updateItems",
    input: {
      teamId: team.id,
      envelopeId,
      data,
    },
    select: ["id"],
  });

describe("envelope.updateItems", () => {
  it("reorders a draft's files and renames one in the same save", async () => {
    const document = await seedEditorDocument();

    await addEnvelopeItem(document.envelopeId, 2);

    const [first, second] = await findItems(document.envelopeId);

    expect(
      await updateItems(document, [
        { envelopeItemId: first.id, title: "Renamed", order: second.order },
        { envelopeItemId: second.id, order: first.order },
      ]),
    ).toMatchObject({ ok: true });
    expect(await findItems(document.envelopeId)).toEqual([
      { ...second, order: first.order },
      { ...first, title: "Renamed", order: second.order },
    ]);
  });

  it("refuses to rename a file of another document", async () => {
    const own = await seedEditorDocument();
    const other = await seedEditorDocument();
    const before = await findItems(other.envelopeId);

    expect(
      refusalCodeOf(
        await updateItems(own, [{ envelopeItemId: other.item.id, title: "Taken over" }]),
      ),
    ).toBe("INVALID_REQUEST");
    expect(await findItems(other.envelopeId)).toEqual(before);
  });
});

const deleteItem = async (userId: number, teamId: number, envelopeId: string, id: string) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelopeItem.delete",
    input: {
      teamId,
      envelopeId,
      id,
    },
    select: ["id"],
  });

describe("envelopeItem.delete", () => {
  it("refuses a user outside the team", async () => {
    const { team, envelopeId, item } = await seedEditorDocument();
    const { user: outsider, team: outsiderTeam } = await seedUser();

    for (const teamId of [team.id, outsiderTeam.id]) {
      expect((await deleteItem(outsider.id, teamId, envelopeId, item.id)).ok).toBe(false);
    }

    expect(await findItems(envelopeId)).toHaveLength(1);
  });
});
