import { setClefFlash } from "@graffiti/server/ai/clef-flash.ts";
import type { AskClefFlash } from "@graffiti/server/ai/clef-flash.ts";
import { createWorkflowJobIo } from "@graffiti/server/jobs/workflow-io.ts";
import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { FileCategoryStatus, EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import { categories, fileCategories } from "../../../db/schema/index";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs } from "../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../server/jobs/run-jobs-in-process";
import { addUploadedPdf, replaceUploadedFile } from "./add-file.server";
import { CHECK_UNCATEGORIZED_FILES_JOB_DEFINITION } from "./categorize-files-job.server";
import { categorizeFile } from "./categorize-files.server";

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
  setClefFlash({ isOn: () => false, run: async () => JSON.stringify({ answers: {} }) });
  await testDb.dispose();
});

// Each test says when uploads ask the AI.
beforeEach(() => {
  setClefFlash({ isOn: () => false, run: async () => JSON.stringify({ answers: {} }) });
});

type Scores = Record<string, number>;

/** Answers each question with the score of the category it names, or 0. */
const answerWith =
  (scores: Scores): AskClefFlash =>
  async ({ questions }) =>
    new Map([...questions].map(([id, question]) => [id, scoreOf(question, scores)]));

const scoreOf = (question: string, scores: Scores) =>
  Object.entries(scores).find(([name]) => question.includes(`category? ${name}:`))?.[1] ?? 0;

/** Has uploads and category changes ask the AI, as they do in production. */
const turnOn = (scores: Scores) => {
  runJobsInProcess();
  setClefFlash({
    isOn: () => true,
    run: async ({ questions }) =>
      JSON.stringify({
        answers: Object.fromEntries(
          Object.entries(questions).map(([id, { instructions }]) => [
            id,
            { noul: scoreOf(instructions, scores) },
          ]),
        ),
      }),
  });
};

const SAMPLE = JSON.stringify({ text: "Payment listing", pictures: [] });

const upload = async (userId: number, sample: string | null = SAMPLE) => {
  const { id } = await addUploadedPdf(userId, {
    name: "Listing.pdf",
    bytes: new TextEncoder().encode("%PDF-1.7"),
    preview: null,
    sample: sample === null ? null : new File([sample], "sample.json"),
  });

  return id;
};

const replaceWithoutSample = async (userId: number, fileId: string) => {
  await db.transaction(async (tx) => {
    await replaceUploadedFile(tx, {
      fileId,
      upload: { storageKey: crypto.randomUUID(), previewKey: null, sampleKey: null },
      userId,
    });
  });
};

const findCategoriesOf = async (fileId: string) => {
  const rows = await db
    .select({
      name: categories.name,
      status: fileCategories.status,
      setBy: fileCategories.setBy,
    })
    .from(fileCategories)
    .innerJoin(categories, eq(categories.id, fileCategories.categoryId))
    .where(eq(fileCategories.fileId, fileId))
    .orderBy(categories.name);

  return rows.map(({ name, status, setBy }) => `${name} ${status} ${setBy}`);
};

const readFile = async (userId: number, id: string) => {
  const result = await callFateAs(userId, {
    kind: "byId",
    type: "File",
    ids: [id],
    select: ["id", "categories", "unsureCategories", "areCategoriesChecked"],
  });

  return result.ok ? result.data : null;
};

const readActivity = async (userId: number, id: string) => {
  const result = await callFateAs(userId, {
    kind: "byId",
    type: "File",
    ids: [id],
    select: ["id", "activity"],
  });

  expect(result).toMatchObject({ ok: true });

  const [file] = result.ok ? ZFilesWithActivitySchema.parse(result.data) : [];

  return file.activity.map(({ text }) => text);
};

const ZFilesWithActivitySchema = z.array(
  z.object({
    activity: z.array(
      z.object({
        text: z.string(),
      }),
    ),
  }),
);

const setOnFile = async (userId: number, fileId: string, name: string, isIn: boolean) => {
  const team = await db.query.files.findFirst({ where: (file) => eq(file.id, fileId) });
  const rows = await db
    .select()
    .from(categories)
    .where(eq(categories.estateId, team?.estateId ?? 0));
  const ids = rows.filter((row) => row.name === name).map(({ id }) => id);

  await callFateAs(userId, {
    kind: "mutation",
    name: "file.setCategories",
    input: { id: fileId, add: isIn ? ids : [], remove: isIn ? [] : ids },
    select: ["id"],
  });
};

const save = async (userId: number, name: string, input: object) =>
  await callFateAs(userId, {
    kind: "mutation",
    name,
    input,
    select: ["id"],
  });

describe("categorizeFile", () => {
  it("puts an upload in every category the AI is sure of, and marks the ones it isn't", async () => {
    const { user } = await seedUser();

    turnOn({ Finance: 0.94, Cleaning: 0.75, Lifts: 0.74, Security: 0.39 });

    expect(await findCategoriesOf(await upload(user.id))).toEqual([
      "Cleaning APPLIED AI",
      "Finance APPLIED AI",
      "Lifts UNSURE AI",
    ]);
  });

  it("shows uncertain categories to council and admins", async () => {
    const { user, team } = await seedUser();
    const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

    turnOn({ Finance: 0.9, Lifts: 0.6 });

    const id = await upload(user.id);

    expect(await readFile(user.id, id)).toEqual([
      expect.objectContaining({ categories: ["Finance"], unsureCategories: ["Lifts"] }),
    ]);
    expect(await readFile(council.id, id)).toEqual([
      expect.objectContaining({ categories: ["Finance"], unsureCategories: ["Lifts"] }),
    ]);
  });

  it("never changes what a person decided", async () => {
    const { user } = await seedUser();
    const fileId = await upload(user.id);

    await setOnFile(user.id, fileId, "Finance", false);
    await setOnFile(user.id, fileId, "Meeting", true);
    await categorizeFile({ fileId, ask: answerWith({ Finance: 0.99, Meeting: 0.01, Lifts: 0.9 }) });

    expect(await findCategoriesOf(fileId)).toEqual([
      `Finance ${FileCategoryStatus.REMOVED} PERSON`,
      "Lifts APPLIED AI",
      "Meeting APPLIED PERSON",
    ]);
  });

  it("drops its own earlier answer when a later run no longer gives it", async () => {
    const { user } = await seedUser();
    const fileId = await upload(user.id);

    await categorizeFile({ fileId, ask: answerWith({ Finance: 0.9 }) });
    await categorizeFile({ fileId, ask: answerWith({ Lifts: 0.9 }) });

    expect(await findCategoriesOf(fileId)).toEqual(["Lifts APPLIED AI"]);
  });

  it("throws its answer away when the file was replaced while it read", async () => {
    const { user } = await seedUser();
    const fileId = await upload(user.id);

    await categorizeFile({
      fileId,
      ask: async (request) => {
        await replaceWithoutSample(user.id, fileId);

        return await answerWith({ Finance: 0.9 })(request);
      },
    });

    expect(await findCategoriesOf(fileId)).toEqual([]);
  });

  it("forgets what it said of a PDF that was replaced, but not what a person did", async () => {
    const { user } = await seedUser();
    const fileId = await upload(user.id);

    await setOnFile(user.id, fileId, "Meeting", true);
    await categorizeFile({ fileId, ask: answerWith({ Finance: 0.9, Lifts: 0.6 }) });
    await replaceWithoutSample(user.id, fileId);

    expect(await findCategoriesOf(fileId)).toEqual(["Meeting APPLIED PERSON"]);
  });

  it("asks again about a category that was reworded while it read, and keeps the rest", async () => {
    const { user, team } = await seedUser();
    const fileId = await upload(user.id);
    const asked: Array<number> = [];

    await categorizeFile({
      fileId,
      ask: async (request) => {
        asked.push(request.questions.size);

        if (asked.length > 1) {
          return await answerWith({ Lifts: 0.1 })(request);
        }

        await db
          .update(categories)
          .set({
            description: "Only the yearly lift inspection",
          })
          .where(and(eq(categories.estateId, team.id), eq(categories.name, "Lifts")));

        return await answerWith({ Finance: 0.9, Lifts: 0.9 })(request);
      },
    });

    expect(await findCategoriesOf(fileId)).toEqual(["Finance APPLIED AI"]);
    expect(asked).toEqual([12, 1]);
    expect((await readActivity(user.id, fileId)).slice(1)).toEqual([
      "The AI chose its categories: Finance",
    ]);
    expect(await readFile(user.id, fileId)).toEqual([
      expect.objectContaining({ areCategoriesChecked: true }),
    ]);
  });

  it("asks nothing about a file whose sample is missing or isn't one, which is still added", async () => {
    const { user } = await seedUser();

    turnOn({ Finance: 0.9 });

    const samples = [
      null,
      "not json",
      JSON.stringify({ text: "x", pictures: ["https://a.test/x"] }),
    ];

    for (const sample of samples) {
      const id = await upload(user.id, sample);

      expect(await findCategoriesOf(id)).toEqual([]);
      expect(await readFile(user.id, id)).toHaveLength(1);
    }
  });
});

describe("areCategoriesChecked", () => {
  it("tells a file that fits nowhere from one the AI hasn't read", async () => {
    const { user } = await seedUser();
    const fileId = await upload(user.id);

    expect(await readFile(user.id, fileId)).toEqual([
      expect.objectContaining({ areCategoriesChecked: false }),
    ]);

    await categorizeFile({ fileId, ask: answerWith({}) });

    expect(await readFile(user.id, fileId)).toEqual([
      expect.objectContaining({ categories: [], areCategoriesChecked: true }),
    ]);

    await replaceWithoutSample(user.id, fileId);

    expect(await readFile(user.id, fileId)).toEqual([
      expect.objectContaining({ areCategoriesChecked: false }),
    ]);
  });

  it("stays false when the AI fails", async () => {
    const { user } = await seedUser();
    const fileId = await upload(user.id);

    await expect(
      categorizeFile({
        fileId,
        ask: async () => {
          throw new Error("Unavailable");
        },
      }),
    ).rejects.toThrow("Unavailable");

    expect(await readFile(user.id, fileId)).toEqual([
      expect.objectContaining({ areCategoriesChecked: false }),
    ]);
  });
});

describe("a category reworded while the AI read", () => {
  it("never says that none fit when the reworded one does", async () => {
    const { user, team } = await seedUser();
    const fileId = await upload(user.id);
    let runs = 0;

    await categorizeFile({
      fileId,
      ask: async (request) => {
        runs += 1;

        if (runs > 1) {
          return await answerWith({ Lifts: 0.9 })(request);
        }

        await db
          .update(categories)
          .set({
            description: "Only the yearly lift inspection",
          })
          .where(and(eq(categories.estateId, team.id), eq(categories.name, "Lifts")));

        return await answerWith({})(request);
      },
    });

    expect((await readActivity(user.id, fileId)).slice(1)).toEqual([
      "The AI chose its categories: Lifts",
    ]);
  });

  it("leaves the file unchecked when asking about it again fails", async () => {
    const { user, team } = await seedUser();
    const fileId = await upload(user.id);
    let runs = 0;

    const run = categorizeFile({
      fileId,
      ask: async (request) => {
        runs += 1;

        if (runs > 1) {
          throw new Error("Unavailable");
        }

        await db
          .update(categories)
          .set({
            description: "Only the yearly lift inspection",
          })
          .where(and(eq(categories.estateId, team.id), eq(categories.name, "Lifts")));

        return await answerWith({})(request);
      },
    });

    await expect(run).rejects.toThrow("Unavailable");
    expect((await readActivity(user.id, fileId)).join()).not.toContain("The AI");
    expect(await readFile(user.id, fileId)).toEqual([
      expect.objectContaining({ areCategoriesChecked: false }),
    ]);
  });
});

describe("a new or reworded category", () => {
  it("has a file the AI never read asked about every category", async () => {
    const { user } = await seedUser();
    const fileId = await upload(user.id);

    turnOn({ Finance: 0.9 });

    await save(user.id, "category.create", { name: "Parking", description: "Season parking" });

    expect(await findCategoriesOf(fileId)).toEqual(["Finance APPLIED AI"]);
  });

  it("is asked of the estate's uncategorized files, and of no other's", async () => {
    const { user } = await seedUser();
    const { user: stranger } = await seedUser();

    turnOn({ Finance: 0.9 });

    const filed = await upload(user.id);

    turnOn({ "R&R": 0.9 });

    const uncategorized = [];

    for (let count = 0; count < 12; count += 1) {
      uncategorized.push(await upload(user.id));
    }

    const strangers = await upload(stranger.id);

    await save(user.id, "category.create", { name: "R&R", description: "Repairs and repainting" });

    for (const id of uncategorized) {
      expect(await findCategoriesOf(id)).toEqual(["R&R APPLIED AI"]);
    }

    expect(await findCategoriesOf(filed)).toEqual(["Finance APPLIED AI"]);
    expect(await findCategoriesOf(strangers)).toEqual([]);
  });

  it("is in a file's activity once, though another file's check had to be tried again", async () => {
    const { user, team } = await seedUser();
    const ids = [await upload(user.id), await upload(user.id)];
    const [category] = await db
      .insert(categories)
      .values({
        estateId: team.id,
        name: "R&R",
        description: "Repairs and repainting",
      })
      .returning();
    let hasFailed = false;

    setClefFlash({
      isOn: () => true,
      run: async ({ questions }) => {
        if (!hasFailed) {
          hasFailed = true;

          throw new Error("Unavailable");
        }

        return JSON.stringify({
          answers: Object.fromEntries(
            Object.entries(questions).map(([id, { instructions }]) => [
              id,
              { noul: scoreOf(instructions, { "R&R": 0.9 }) },
            ]),
          ),
        });
      },
    });

    await CHECK_UNCATEGORIZED_FILES_JOB_DEFINITION.handler({
      payload: { estateId: team.id, categoryId: category.id },
      io: createWorkflowJobIo({
        instanceId: "test-retry",
        step: {
          do: async (_name, callback) => await callback().catch(async () => await callback()),
          sleep: async () => {},
        },
        startJob: async () => {},
      }),
    });

    for (const id of ids) {
      expect((await readActivity(user.id, id)).slice(1)).toEqual([
        "The AI chose its categories: R&R",
      ]);
    }
  });

  it("is saved even when the AI can't be reached", async () => {
    const { user, team } = await seedUser();

    await upload(user.id);
    runJobsInProcess();
    setClefFlash({
      isOn: () => true,
      run: async () => {
        throw new Error("Unavailable");
      },
    });

    await save(user.id, "category.create", { name: "Parking", description: "Season parking" });

    const saved = await db.select().from(categories).where(eq(categories.estateId, team.id));

    expect(saved.map(({ name }) => name)).toContain("Parking");
  });
});

describe("a file's activity", () => {
  it("says which categories the AI chose", async () => {
    const { user } = await seedUser({ name: "Casey Example" });

    turnOn({ Finance: 0.9, Cleaning: 0.8, Lifts: 0.5 });

    expect(await readActivity(user.id, await upload(user.id))).toEqual([
      "Casey Example uploaded it",
      "The AI chose its categories: Cleaning, Finance",
    ]);
  });

  it("says when no category fits, and not again when a new one doesn't either", async () => {
    const { user } = await seedUser({ name: "Casey Example" });

    turnOn({ Finance: 0.2 });

    const id = await upload(user.id);

    await save(user.id, "category.create", { name: "Parking", description: "Season parking" });

    expect(await readActivity(user.id, id)).toEqual([
      "Casey Example uploaded it",
      "The AI found no category that fits",
    ]);
  });

  it("doesn't name a category the AI isn't sure of", async () => {
    const { user } = await seedUser({ name: "Casey Example" });

    turnOn({ Lifts: 0.5 });

    expect(await readActivity(user.id, await upload(user.id))).toEqual([
      "Casey Example uploaded it",
      "The AI wasn’t sure of its category",
    ]);
  });

  it("says when the AI had nothing to read", async () => {
    const { user } = await seedUser({ name: "Casey Example" });

    turnOn({ Finance: 0.9 });

    expect(await readActivity(user.id, await upload(user.id, null))).toEqual([
      "Casey Example uploaded it",
      "The AI couldn’t check its categories",
    ]);
  });

  it("says when the AI couldn't be reached", async () => {
    const { user } = await seedUser({ name: "Casey Example" });

    runJobsInProcess();
    setClefFlash({
      isOn: () => true,
      run: async () => {
        throw new Error("Unavailable");
      },
    });

    expect(await readActivity(user.id, await upload(user.id))).toEqual([
      "Casey Example uploaded it",
      "The AI couldn’t check its categories",
    ]);
  });

  it("says how much smaller the browser made it, and ignores a size that isn't larger", async () => {
    const { user } = await seedUser({ name: "Casey Example" });
    const pdf = {
      name: "Scan.pdf",
      bytes: new Uint8Array(2_000_000),
      preview: null,
      sample: null,
    };
    const smaller = await addUploadedPdf(user.id, { ...pdf, originalSize: 61_400_000 });
    const same = await addUploadedPdf(user.id, { ...pdf, originalSize: 2_000_000 });

    expect(await readActivity(user.id, smaller.id)).toEqual([
      "Casey Example uploaded it",
      "Made smaller to upload, from 61.4 MB to 2 MB",
    ]);
    expect(await readActivity(user.id, same.id)).toEqual(["Casey Example uploaded it"]);
  });
});
