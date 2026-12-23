import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { PDF } from "@libpdf/core";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import {
  documentDatas,
  envelopeItems,
  envelopes,
  files,
  fileVersions,
  recipients,
  vendors,
  workAreas,
} from "../../../../db/schema/index";
import { seedCompletedDocument } from "../../../../db/seed/documents";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { jobs } from "../../../server/jobs/client";
import { CRON_JOB_NAMES } from "../../../server/jobs/cron-jobs";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import { run } from "./file-completed-envelope.handler.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const stored = new Map<string, Uint8Array>();

beforeAll(async () => {
  testDb = await createTestDb();

  setStorageProvider({
    uploadFile: async ({ name, body }) => {
      const key = `copy-${stored.size}/${name}`;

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

const createPdf = async (pageCount: number) => {
  const pdf = PDF.create();

  for (let page = 0; page < pageCount; page += 1) {
    pdf.addPage();
  }

  return await pdf.save();
};

/** Two pages as uploaded, and three once sealing has added its certificate. */
const storeSealedPdf = async (key: string) => {
  stored.set(`${key}-original`, await createPdf(2));
  stored.set(`${key}-sealed`, await createPdf(3));

  return {
    data: `${key}-sealed`,
    initialData: `${key}-original`,
  };
};

const seedSealedContract = async (signers: Array<{ name: string; hasAccount?: boolean }>) => {
  const { user, team } = await seedUser();
  const emails = signers.map(() => seedTestEmail());
  const { id } = await seedCompletedDocument(user, team.id, emails);

  for (const [index, { name, hasAccount = false }] of signers.entries()) {
    await db
      .update(recipients)
      .set({
        name,
        userId: hasAccount ? user.id : null,
      })
      .where(eq(recipients.email, emails[index]));
  }

  await db
    .update(envelopes)
    .set({
      title: "Lift contract",
      completedAt: new Date("2026-12-23T04:00:00Z"),
    })
    .where(eq(envelopes.id, id));

  const [item] = await db.select().from(envelopeItems).where(eq(envelopeItems.envelopeId, id));

  await db
    .update(documentDatas)
    .set(await storeSealedPdf(id))
    .where(eq(documentDatas.id, item.documentDataId));

  return { id, teamId: team.id };
};

const fileEnvelope = async (envelopeId: string) => {
  runJobsInProcess();

  await jobs.triggerJob({
    name: "internal.file-completed-envelope",
    payload: {
      envelopeId,
    },
  });
};

const findFiled = async (envelopeId: string) =>
  await db
    .select({
      id: files.id,
      name: files.name,
      signedAt: files.signedAt,
      vendor: vendors.name,
      kind: fileVersions.kind,
      storageKey: fileVersions.storageKey,
      contentPageCount: fileVersions.contentPageCount,
    })
    .from(envelopeItems)
    .innerJoin(files, eq(files.id, envelopeItems.fileId))
    .innerJoin(fileVersions, eq(fileVersions.fileId, files.id))
    .leftJoin(vendors, eq(vendors.id, files.vendorId))
    .where(eq(envelopeItems.envelopeId, envelopeId))
    .orderBy(envelopeItems.order);

describe("filing a completed contract", () => {
  it("keeps its own copy of the sealed PDF, under the one signer without an account", async () => {
    const { id } = await seedSealedContract([
      { name: "Up and Down Lifts Example" },
      { name: "Casey Example", hasAccount: true },
    ]);

    await fileEnvelope(id);

    const filed = await findFiled(id);

    expect(filed).toEqual([
      {
        name: "Lift contract",
        signedAt: new Date("2026-12-23T04:00:00Z"),
        vendor: "Up and Down Lifts Example",
        id: expect.any(String),
        kind: "SIGNED",
        storageKey: expect.stringMatching(/^copy-/),
        contentPageCount: 2,
      },
    ]);
    expect(stored.get(filed[0].storageKey)).toEqual(stored.get(`${id}-sealed`));
  });

  it("files it once when run twice, and leaves no spare copies", async () => {
    const { id } = await seedSealedContract([{ name: "Lee Lorem" }]);

    await fileEnvelope(id);

    const storedCount = stored.size;

    await fileEnvelope(id);

    expect(await findFiled(id)).toHaveLength(1);
    expect(stored.size).toBe(storedCount);
  });

  it("keeps the filed copies when its last step runs again", async () => {
    const { id } = await seedSealedContract([{ name: "Lee Lorem" }]);

    await run({
      payload: {
        envelopeId: id,
      },
      io: {
        // What a Workflow does when it loses a step's result after the step has finished.
        runTask: async (name, callback) => {
          if (name === "file") {
            await callback();
          }

          return await callback();
        },
        triggerJob: async () => {},
        wait: async () => {},
        logger: console,
      },
    });

    const [filed] = await findFiled(id);

    expect(stored.has(filed.storageKey)).toBe(true);
  });

  it("makes a file of each PDF, named after it when there are several", async () => {
    const { id } = await seedSealedContract([{ name: "Lee Lorem" }]);
    const [data] = await db
      .insert(documentDatas)
      .values(await storeSealedPdf(`${id}-second`))
      .returning();

    await db.insert(envelopeItems).values({
      id: `${id}-second`,
      title: "Price schedule",
      order: 2,
      envelopeId: id,
      documentDataId: data.id,
    });

    await fileEnvelope(id);

    const filed = await findFiled(id);

    expect(filed).toHaveLength(2);
    expect(filed[1].name).toBe("Price schedule");
  });

  it("doesn't guess the vendor between two signers without accounts", async () => {
    const { id } = await seedSealedContract([{ name: "Lee Lorem" }, { name: "Sam Sample" }]);

    await fileEnvelope(id);

    expect(await findFiled(id)).toMatchObject([{ vendor: null }]);
  });

  it("does not file a refused contract", async () => {
    const { id } = await seedSealedContract([{ name: "Lee Lorem" }]);

    await db
      .update(envelopes)
      .set({
        status: DocumentStatus.REJECTED,
      })
      .where(eq(envelopes.id, id));

    await fileEnvelope(id);

    expect(await findFiled(id)).toEqual([]);
  });

  it("keeps the file and its PDF after the original is erased", async () => {
    const { id } = await seedSealedContract([{ name: "Lee Lorem" }]);

    await fileEnvelope(id);

    const [filed] = await findFiled(id);

    await db.delete(envelopes).where(eq(envelopes.id, id));

    expect(await db.select().from(files).where(eq(files.id, filed.id))).toHaveLength(1);
    expect(stored.has(filed.storageKey)).toBe(true);
  });
});

describe("the filing sweep", () => {
  it("files what has no file, even a hidden contract, and skips the rest", async () => {
    const filed = await seedSealedContract([{ name: "Lee Lorem" }]);
    const hidden = await seedSealedContract([{ name: "Sam Sample" }]);
    const refused = await seedSealedContract([{ name: "Pat Placeholder" }]);

    await fileEnvelope(filed.id);
    await db
      .update(envelopes)
      .set({
        deletedAt: new Date(),
      })
      .where(eq(envelopes.id, hidden.id));
    await db
      .update(envelopes)
      .set({
        status: DocumentStatus.REJECTED,
      })
      .where(eq(envelopes.id, refused.id));

    const { startedJobs } = runJobsInProcess();

    await jobs.triggerJob({
      name: CRON_JOB_NAMES.fileCompletedEnvelopesSweep,
      payload: {},
    });

    const startedIds = startedJobs
      .filter(({ name }) => name === "internal.file-completed-envelope")
      .map(({ payload }) => payload);

    expect(startedIds).toEqual([{ envelopeId: hidden.id }]);
    expect(await findFiled(hidden.id)).toHaveLength(1);
  });
});

describe("a new estate", () => {
  it("starts with approved areas of work", async () => {
    const { team } = await seedUser();
    const areas = await db.select().from(workAreas).where(eq(workAreas.teamId, team.id));

    expect(areas).toHaveLength(11);
    expect(areas).toContainEqual(expect.objectContaining({ name: "Lifts", status: "APPROVED" }));
  });
});
