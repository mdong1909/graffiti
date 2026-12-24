import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { DocumentStatus, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { PDF } from "@libpdf/core";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { envelopeItems, envelopes, files, fileVersions } from "../../../db/schema/index";
import { seedFile } from "../../../db/seed/files";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { assertFound } from "../../../db/seed/utils";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { UNSAFE_createEnvelopeItems } from "../esignature/documents/create-envelope-items.server";
import { addUploadedPdf } from "./add-file.server";
import { readFilePdf } from "./read-file-pdf.server";
import { emptyTrash } from "./trash.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const stored = new Map<string, Uint8Array>();

beforeAll(async () => {
  testDb = await createTestDb();

  setStorageProvider({
    uploadFile: async ({ name, body }) => {
      const key = `${crypto.randomUUID()}/${name}`;

      stored.set(key, new Uint8Array(body));

      return { key };
    },
    getFile: async (key) => stored.get(key) ?? null,
    deleteFile: async (key) => {
      stored.delete(key);
    },
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const createPdf = async () => {
  const pdf = PDF.create();

  pdf.addPage();

  return await pdf.save();
};

const seedEstate = async () => {
  const { user: owner, team } = await seedUser();
  const agent = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.AGENT });
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

  return { owner, agent, council, teamId: team.id };
};

const upload = async (userId: number) => {
  const { id } = await addUploadedPdf(userId, { name: "Minutes.pdf", bytes: await createPdf() });
  const version = assertFound(
    await db.query.fileVersions.findFirst({
      where: eq(fileVersions.fileId, id),
    }),
    "version",
  );

  return { id, versionId: version.id, storageKey: version.storageKey };
};

const change = async (userId: number, name: "trash" | "restore" | "update", id: string) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: `file.${name}`,
    input: { id },
    select: ["id", "deletedOn"],
  });

const listIds = async (userId: number) =>
  JSON.stringify(await callFateAs(userId, { kind: "query", name: "files", select: ["files.id"] }));

const findFile = async (id: string) =>
  await db.query.files.findFirst({
    where: eq(files.id, id),
  });

const requestSignatures = async (userId: number, teamId: number, fileId: string) => {
  const result = await callFateAs(userId, {
    kind: "mutation",
    name: "envelope.requestSignatures",
    input: { teamId, fileId },
    select: ["envelopeId"],
  });
  const item = await db.query.envelopeItems.findFirst({
    where: eq(envelopeItems.fileId, fileId),
  });

  return { result, envelopeId: item?.envelopeId ?? "" };
};

const findEnvelope = async (id: string) =>
  await db.query.envelopes.findFirst({
    where: eq(envelopes.id, id),
    with: {
      envelopeItems: true,
    },
  });

/** Where signing's own copies of a request's PDFs are stored, in order. */
const findWorkingCopies = async (envelopeId: string) => {
  const items = await db.query.envelopeItems.findMany({
    where: eq(envelopeItems.envelopeId, envelopeId),
    orderBy: asc(envelopeItems.order),
    with: {
      documentData: true,
    },
  });

  return items.map(({ documentData }) => documentData.data);
};

describe("file.trash", () => {
  it("lets a council member delete their own file, but not an agent's", async () => {
    const { agent, council } = await seedEstate();
    const own = await upload(council.id);
    const theirs = await upload(agent.id);

    expect(await change(council.id, "trash", own.id)).toMatchObject({ ok: true });
    expect(refusalCodeOf(await change(council.id, "trash", theirs.id))).toBe("UNAUTHORIZED");
    expect(await findFile(own.id)).toMatchObject({ deletedById: council.id });
    expect((await findFile(theirs.id))?.deletedAt).toBeNull();
  });

  it("refuses every role a file that was signed or ever sent, and leaves its new draft alone", async () => {
    const { owner, agent, council, teamId } = await seedEstate();
    const sent = await upload(council.id);
    const signed = await seedFile({ teamId });
    const first = await requestSignatures(agent.id, teamId, sent.id);

    await db
      .update(envelopes)
      .set({ status: DocumentStatus.REJECTED })
      .where(eq(envelopes.id, first.envelopeId));

    expect((await requestSignatures(agent.id, teamId, sent.id)).result).toMatchObject({ ok: true });

    for (const user of [owner, agent, council]) {
      expect(refusalCodeOf(await change(user.id, "trash", sent.id))).toBe("INVALID_REQUEST");
      expect(await change(user.id, "trash", signed.id)).toMatchObject({ ok: false });
    }

    expect((await findFile(sent.id))?.deletedAt).toBeNull();
    expect((await findFile(signed.id))?.deletedAt).toBeNull();
    expect(
      await db.query.envelopeItems.findMany({
        where: eq(envelopeItems.fileId, sent.id),
      }),
    ).toHaveLength(2);
  });

  it("takes the file out of its draft, and the draft goes with its last file", async () => {
    const { agent, teamId } = await seedEstate();
    const file = await upload(agent.id);
    const { envelopeId } = await requestSignatures(agent.id, teamId, file.id);

    await UNSAFE_createEnvelopeItems({
      files: [
        {
          file: new File([new Uint8Array(await createPdf())], "Second.pdf", {
            type: "application/pdf",
          }),
        },
      ],
      envelope: assertFound(await findEnvelope(envelopeId), "envelope"),
      user: agent,
      apiRequestMetadata: { requestMetadata: {}, source: "app", auth: "session" },
    });

    const copies = await findWorkingCopies(envelopeId);

    expect(copies.map((key) => stored.has(key))).toEqual([true, true]);
    expect(await change(agent.id, "trash", file.id)).toMatchObject({ ok: true });
    expect(copies.map((key) => stored.has(key))).toEqual([false, true]);

    const [second, ...others] = (await findEnvelope(envelopeId))?.envelopeItems ?? [];

    expect(others).toEqual([]);
    expect(second.fileId).not.toBe(file.id);

    expect(await change(agent.id, "trash", second.fileId)).toMatchObject({ ok: true });
    expect(await findEnvelope(envelopeId)).toBeUndefined();
    expect(copies.map((key) => stored.has(key))).toEqual([false, false]);
    expect(stored.has(file.storageKey)).toBe(true);
  });

  it("refuses another estate's file", async () => {
    const { owner } = await seedEstate();
    const other = await seedEstate();
    const file = await upload(owner.id);

    expect(refusalCodeOf(await change(other.owner.id, "trash", file.id))).toBe("NOT_FOUND");
    expect((await findFile(file.id))?.deletedAt).toBeNull();
  });
});

describe("a file in the trash", () => {
  it("can't be opened, changed or sent, and is there only for a manager and whoever uploaded it", async () => {
    const { agent, council, teamId } = await seedEstate();
    const other = await seedTeamMember({ teamId, role: TeamMemberRole.COUNCIL });
    const file = await upload(council.id);

    await change(council.id, "trash", file.id);

    expect(await readFilePdf(agent.id, file.versionId)).toBeNull();
    expect(refusalCodeOf(await change(agent.id, "update", file.id))).toBe("NOT_FOUND");
    expect(refusalCodeOf((await requestSignatures(agent.id, teamId, file.id)).result)).toBe(
      "NOT_FOUND",
    );
    expect(await listIds(agent.id)).toContain(file.id);
    expect(await listIds(council.id)).toContain(file.id);
    expect(await listIds(other.id)).not.toContain(file.id);
  });

  it("opens again once it is restored, which another council member can't do", async () => {
    const { council, teamId } = await seedEstate();
    const other = await seedTeamMember({ teamId, role: TeamMemberRole.COUNCIL });
    const file = await upload(council.id);

    await change(council.id, "trash", file.id);

    expect(await change(other.id, "restore", file.id)).toMatchObject({ ok: false });
    expect(await readFilePdf(council.id, file.versionId)).toBeNull();

    expect(await change(council.id, "restore", file.id)).toMatchObject({
      ok: true,
      data: { deletedOn: null },
    });
    expect((await readFilePdf(council.id, file.versionId))?.bytes).toEqual(
      stored.get(file.storageKey),
    );
  });
});

const trashAt = async (id: string, userId: number, deletedAt: Date) => {
  await db.update(files).set({ deletedAt, deletedById: userId }).where(eq(files.id, id));
};

describe("file.restore after 30 days", () => {
  it("leaves the file in the trash, unlisted, since some of its PDFs may be gone", async () => {
    const { owner } = await seedEstate();
    const file = await upload(owner.id);

    await trashAt(file.id, owner.id, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));

    expect(refusalCodeOf(await change(owner.id, "restore", file.id))).toBe("NOT_FOUND");
    expect((await findFile(file.id))?.deletedAt).not.toBeNull();
    expect(await listIds(owner.id)).not.toContain(file.id);
  });
});

describe("emptyTrash", () => {
  const DELETED_AT = new Date("2026-01-01T00:00:00Z");

  it("removes files after 30 days with their PDFs, and keeps newer ones and any PDF another file uses", async () => {
    const { owner } = await seedEstate();
    const [due, recent, sharing, kept] = [
      await upload(owner.id),
      await upload(owner.id),
      await upload(owner.id),
      await upload(owner.id),
    ];

    await db.insert(fileVersions).values({
      fileId: kept.id,
      kind: "UPLOADED",
      storageKey: sharing.storageKey,
    });
    await trashAt(due.id, owner.id, DELETED_AT);
    await trashAt(sharing.id, owner.id, DELETED_AT);
    await trashAt(recent.id, owner.id, new Date("2026-01-01T00:00:01Z"));

    expect(await emptyTrash(new Date("2026-01-31T00:00:00Z"), 50)).toBe(2);

    expect(await findFile(due.id)).toBeUndefined();
    expect(await findFile(sharing.id)).toBeUndefined();
    expect(await findFile(recent.id)).toBeDefined();
    expect(stored.has(due.storageKey)).toBe(false);
    expect(stored.has(sharing.storageKey)).toBe(true);
    expect(stored.has(recent.storageKey)).toBe(true);
    expect(stored.has(kept.storageKey)).toBe(true);
  });

  it("keeps the file for the next run when storage fails", async () => {
    const { owner } = await seedEstate();
    const file = await upload(owner.id);

    await trashAt(file.id, owner.id, DELETED_AT);

    const { delete: remove } = stored;

    stored.delete = () => {
      throw new Error("Storage is down");
    };

    await expect(emptyTrash(new Date("2026-01-31T00:00:00Z"), 50)).rejects.toThrow(
      "Storage is down",
    );

    stored.delete = remove;

    expect(await findFile(file.id)).toBeDefined();
    expect(await emptyTrash(new Date("2026-01-31T00:00:00Z"), 50)).toBe(1);
    expect(await findFile(file.id)).toBeUndefined();
  });
});
