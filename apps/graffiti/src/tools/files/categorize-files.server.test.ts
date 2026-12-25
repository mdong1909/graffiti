import { setClefFlash } from "@graffiti/server/ai/clef-flash.ts";
import type { AskClefFlash } from "@graffiti/server/ai/clef-flash.ts";
import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { FileCategoryStatus, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { categories, fileCategories } from "../../../db/schema/index";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs } from "../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../server/jobs/run-jobs-in-process";
import { addUploadedPdf, replaceUploadedFile } from "./add-file.server";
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

const setOnFile = async (userId: number, fileId: string, name: string, isIn: boolean) => {
  const team = await db.query.files.findFirst({ where: (file) => eq(file.id, fileId) });
  const rows = await db
    .select()
    .from(categories)
    .where(eq(categories.teamId, team?.teamId ?? 0));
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

  it("shows what it isn't sure of only to those who can say", async () => {
    const { user, team } = await seedUser();
    const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

    turnOn({ Finance: 0.9, Lifts: 0.6 });

    const id = await upload(user.id);

    expect(await readFile(user.id, id)).toEqual([
      expect.objectContaining({ categories: ["Finance"], unsureCategories: ["Lifts"] }),
    ]);
    expect(await readFile(council.id, id)).toEqual([
      expect.objectContaining({ categories: ["Finance"], unsureCategories: [] }),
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
          .where(and(eq(categories.teamId, team.id), eq(categories.name, "Lifts")));

        return await answerWith({ Finance: 0.9, Lifts: 0.9 })(request);
      },
    });

    expect(await findCategoriesOf(fileId)).toEqual(["Finance APPLIED AI"]);
    expect(asked).toEqual([12, 1]);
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
          .where(and(eq(categories.teamId, team.id), eq(categories.name, "Lifts")));

        return await answerWith({})(request);
      },
    });

    await expect(run).rejects.toThrow("Unavailable");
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

    const saved = await db.select().from(categories).where(eq(categories.teamId, team.id));

    expect(saved.map(({ name }) => name)).toContain("Parking");
  });
});
