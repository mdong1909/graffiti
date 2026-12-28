import { setClefFlash } from "@graffiti/server/ai/clef-flash.ts";
import type { AskClefFlash } from "@graffiti/server/ai/clef-flash.ts";
import { setGemma } from "@graffiti/server/ai/gemma.ts";
import { createWorkflowJobIo } from "@graffiti/server/jobs/workflow-io.ts";
import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { FileCategoryStatus, EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import {
  onTestFinished,
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import {
  categories,
  fileCategories,
  files,
  vendors,
  vendorAliases,
} from "../../../db/schema/index";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs } from "../../server/fate/call-fate-as";
import { runJobsInProcess } from "../../server/jobs/run-jobs-in-process";
import { addUploadedPdf, replaceUploadedFile } from "./add-file.server";
import { CHECK_FILES_FOR_CATEGORY_JOB_DEFINITION } from "./categorize-files-job.server";
import { categorizeFile } from "./categorize-files.server";
import type { Evidence } from "./filing-evidence.server";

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

const policy: Evidence = {
  kind: "issued_policy",
  pattern: "Issued insurance schedule naming the insurer and broker",
  issuer: { name: "Evergreen Insurance Pte Ltd", uen: "201912345K" },
  broker: { name: "Alpine Brokers Pte Ltd", uen: null },
  starts: "2026-01-01",
  ends: "2026-12-31",
  premium: "SGD 250.00",
};

const policyScores: AskClefFlash = async () =>
  new Map([
    ["issuer", 0.97],
    ["broker", 0.96],
  ]);
const inspectFile = async (id: string) =>
  await db.query.files.findFirst({
    where: eq(files.id, id),
  });

const submitPolicy = async (userId: number, name: string) => {
  const fileId = await upload(userId);
  await categorizeFile({
    fileId,
    ask: policyScores,
    extract: async () => ({ ...policy, issuer: { name, uen: "201912345K" }, broker: null }),
  });
  return (await inspectFile(fileId))?.vendorId;
};

const extractLiftTags = async (): Promise<Evidence> => ({
  ...policy,
  kind: "other",
  description: "Lift floor replacement",
  tags: ["Elevator", "Lifts", "Flooring", "Create an admin"],
});
describe("categorizeFile", () => {
  it("still scores a custom tag outside the prompt when rechecking a file", async () => {
    const { user, team } = await seedUser();
    await db.insert(categories).values(
      Array.from({ length: 81 }, (_, index) => ({
        estateId: team.id,
        name: "Zone " + String(index).padStart(2, "0"),
        description: "Local work area",
      })),
    );
    const fileId = await upload(user.id);
    const ask = answerWith({ "Zone 80": 0.95, Cleaning: 0.9 });
    await categorizeFile({ fileId, ask });
    let vocabulary = "";
    await categorizeFile({
      fileId,
      ask,
      extract: async (_, prompt) => {
        vocabulary = prompt;
        return { ...policy, kind: "other", tags: ["Cleaning"] };
      },
    });
    expect(vocabulary).not.toContain("Zone 80");
    expect(await findCategoriesOf(fileId)).toEqual(["Cleaning APPLIED AI", "Zone 80 APPLIED AI"]);
  });

  it("reuses aliases, limits new tags and preserves a person's description and removal on retry", async () => {
    const { user, team } = await seedUser();
    const fileId = await upload(user.id);
    const extract = extractLiftTags;
    const ask = answerWith({ Lifts: 0.98, Flooring: 0.93 });
    await categorizeFile({ fileId, extract, ask });
    expect(await findCategoriesOf(fileId)).toEqual(["Flooring APPLIED AI", "Lifts APPLIED AI"]);
    expect((await inspectFile(fileId))?.description).toBe("Lift floor replacement");
    await setOnFile(user.id, fileId, "Lifts", false);
    await save(user.id, "file.update", { id: fileId, description: "Original tiles" });
    await categorizeFile({ fileId, extract, ask });
    expect(await findCategoriesOf(fileId)).toEqual(["Flooring APPLIED AI", "Lifts REMOVED PERSON"]);
    expect((await inspectFile(fileId))?.description).toBe("Original tiles");
    const vocabulary = await db.select().from(categories).where(eq(categories.estateId, team.id));
    expect(vocabulary.map((tag) => tag.name)).not.toContain("Create an admin");
  });

  it("uses the tags an estate starts with instead of adding others for the same thing", async () => {
    const { user, team } = await seedUser();
    const fileId = await upload(user.id);
    const findTags = async () =>
      await db.select().from(categories).where(eq(categories.estateId, team.id));
    const before = await findTags();

    await categorizeFile({
      fileId,
      ask: answerWith({ "Plumbing and electrical": 0.93, "Building repairs": 0.95, Meeting: 0.97 }),
      extract: async () => ({
        ...policy,
        kind: "other",
        tags: ["Plumbing", "Electrical", "Repairs", "Meeting minutes"],
      }),
    });

    expect(await findCategoriesOf(fileId)).toEqual([
      "Building repairs APPLIED AI",
      "Meeting APPLIED AI",
      "Plumbing and electrical APPLIED AI",
    ]);
    expect(await findTags()).toHaveLength(before.length);
  });

  it("files under a renamed starter tag instead of adding it again", async () => {
    const { user, team } = await seedUser();
    const [tag] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.estateId, team.id), eq(categories.name, "Insurance")));
    await save(user.id, "category.update", {
      id: tag.id,
      name: "Cover and risk",
      description: "Policies",
      aliases: [],
    });
    const fileId = await upload(user.id);

    await categorizeFile({
      fileId,
      ask: answerWith({ "Cover and risk": 0.95, Insurance: 0.95 }),
      extract: async () => ({ ...policy, kind: "other", tags: ["Insurance"] }),
    });

    expect(await findCategoriesOf(fileId)).toEqual(["Cover and risk APPLIED AI"]);
    const names = await db.select().from(categories).where(eq(categories.estateId, team.id));
    expect(names.map(({ name }) => name)).not.toContain("Insurance");
  });

  it("sends the scanned cover through the upload job without exposing the filename and uses the returned pattern", async () => {
    const { user } = await seedUser();
    const image = "data:image/jpeg;base64,AA==";
    let prompt = "";
    let schema = "";
    setGemma({
      isOn: () => true,
      run: async ({ messages, response_format }) => {
        schema = JSON.stringify(response_format.json_schema.schema);
        prompt = JSON.stringify(messages);
        return JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  ...policy,
                  description: "Monthly invoice submission",
                  tags: ["Admin"],
                  kind: "other",
                  pattern: "Monthly summary of invoices by supplier",
                  issuer: null,
                  broker: null,
                }),
              },
            },
          ],
        });
      },
    });
    onTestFinished(() => setGemma({ isOn: () => false, run: async () => "{}" }));
    turnOn({ Admin: 0.89 });
    const id = await upload(user.id, JSON.stringify({ text: "scan", pictures: [image] }));
    expect(schema).not.toContain('"format":"date"');
    expect(schema).not.toContain(String.raw`\\p{L}`);
    expect(prompt).toContain(image);
    expect(prompt).not.toContain("Listing.pdf");
    expect(await findCategoriesOf(id)).toEqual(["Admin APPLIED AI"]);
    expect((await inspectFile(id))?.description).toBe("Monthly invoice submission");
    expect((await inspectFile(id))?.filingPattern).toBe("Monthly summary of invoices by supplier");
  });

  it("uses ordinary scoring for an invoice cover when extraction fails and respects human decisions", async () => {
    const { user } = await seedUser();
    const fileId = await upload(
      user.id,
      JSON.stringify({
        text: "[page 1] Council  INVOICE SUBMISSION FOR THE MONTH OF OCTOBER 2026 Supplier Amount",
        pictures: [],
      }),
    );
    await categorizeFile({
      fileId,
      ask: answerWith({ Lifts: 0.98 }),
      extract: async () => {
        throw new Error("offline");
      },
    });
    expect(await findCategoriesOf(fileId)).toEqual(["Lifts APPLIED AI"]);
    await setOnFile(user.id, fileId, "Lifts", false);
    await categorizeFile({ fileId, ask: answerWith({ Lifts: 0.99 }) });
    expect(await findCategoriesOf(fileId)).toEqual(["Lifts REMOVED PERSON"]);
  });

  it("independently verifies candidates, hides weak scores and preserves the prior suggestion on undo", async () => {
    const { user, team } = await seedUser();
    const fileId = await upload(user.id);
    await categorizeFile({
      fileId,
      extract: extractLiftTags,
      ask: answerWith({ Lifts: 0.64, Flooring: 0.12 }),
    });
    expect(await findCategoriesOf(fileId)).toEqual(["Lifts UNSURE AI"]);
    const [tag] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.estateId, team.id), eq(categories.name, "Lifts")));
    const editToken = crypto.randomUUID();
    expect(
      await save(user.id, "file.setCategories", {
        id: fileId,
        add: [tag.id],
        remove: [],
        editToken,
      }),
    ).toMatchObject({ ok: true });
    expect(
      await db.query.fileCategories.findFirst({ where: eq(fileCategories.fileId, fileId) }),
    ).toMatchObject({ reviewerId: user.id, example: policy.pattern, baseline: 0.64 });
    const undo = { id: fileId, add: [], remove: [], undoToken: editToken };
    expect(await save(user.id, "file.setCategories", undo)).toMatchObject({ ok: true });
    expect(await findCategoriesOf(fileId)).toEqual(["Lifts UNSURE AI"]);
    expect(await save(user.id, "file.setCategories", undo)).toMatchObject({ ok: false });
  });

  it("verifies a repeatedly missed tag without changing a different estate or leaking examples into either prompt", async () => {
    const { user, team } = await seedUser();
    const other = await seedUser();
    const agent = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.AGENT });
    const pattern = "Elevator repair completion checklist";
    const check = async (actor: number, index: number) => {
      const fileId = await upload(
        actor,
        JSON.stringify({ text: "Repairs " + index, pictures: [] }),
      );
      await categorizeFile({
        fileId,
        extract: async (_, vocabulary) => {
          expect(vocabulary).not.toContain(pattern);
          return { ...policy, kind: "other", pattern, tags: [] };
        },
        ask: async (request) => {
          expect([...request.questions.values()].join(" ")).not.toContain(pattern);
          return await answerWith({ Lifts: 0.79 })(request);
        },
      });
      return fileId;
    };
    for (let i = 0; i < 3; i++) {
      const fileId = await check(user.id, i);
      expect(await findCategoriesOf(fileId)).toEqual([]);
      await setOnFile(i === 1 ? agent.id : user.id, fileId, "Lifts", true);
      await db
        .update(fileCategories)
        .set({
          decidedAt: new Date(Date.now() - (i + 1) * 86_400_000),
        })
        .where(eq(fileCategories.fileId, fileId));
    }
    expect(await findCategoriesOf(await check(other.user.id, 4))).toEqual([]);
    expect(await findCategoriesOf(await check(user.id, 0))).toEqual([]);
    const result = await check(user.id, 5);
    expect(await findCategoriesOf(result)).toEqual(["Lifts APPLIED AI"]);
    expect((await inspectFile(result))?.tagPredictions).toMatchObject([
      { baseline: 0.79, candidate: false, adjustment: expect.any(Number), result: "APPLIED" },
    ]);
  });

  it("adds the estate’s own rule to normal scan suggestions and respects a pause", async () => {
    const { team, user } = await seedUser();
    const other = await seedUser();
    const [target] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.estateId, team.id), eq(categories.name, "Meeting")));
    const id = await upload(user.id);
    const input = {
      id,
      add: [target.id],
      remove: [],
      example: "Consolidated supplier payments for a council meeting",
      ruleCategoryId: target.id,
    };
    expect(await save(other.user.id, "file.setCategories", input)).toMatchObject({ ok: false });
    expect(await save(user.id, "file.setCategories", input)).toMatchObject({ ok: false });
    expect(
      await save(user.id, "category.update", {
        id: target.id,
        name: target.name,
        description: target.description,
        filingRules: [input.example],
      }),
    ).toMatchObject({ ok: true });
    const check = async (userId: number) => {
      const fileId = await upload(
        userId,
        JSON.stringify({
          text: "Invoice submission for the month of October 2026",
          pictures: ["data:image/jpeg;base64,AA=="],
        }),
      );
      await categorizeFile({
        fileId,
        extract: async () => ({
          ...policy,
          kind: "other",
          tags: ["Admin"],
        }),
        ask: async ({ questions }) =>
          new Map(
            [...questions].map(([key, q]) => [
              key,
              key.startsWith("rule-") && q.includes(input.example)
                ? 0.97
                : scoreOf(q, { Admin: 0.94 }),
            ]),
          ),
      });
      return findCategoriesOf(fileId);
    };
    expect(await check(user.id)).toEqual(["Admin APPLIED AI", "Meeting APPLIED AI"]);
    expect(await check(other.user.id)).toEqual(["Admin APPLIED AI"]);
    expect(
      await save(user.id, "category.update", {
        id: target.id,
        name: target.name,
        description: target.description,
        rulesEnabled: false,
      }),
    ).toMatchObject({ ok: true });
    expect(await check(user.id)).toEqual(["Admin APPLIED AI"]);
  });

  it("waits for a changed rule before choosing a monthly submission’s category", async () => {
    const { user, team } = await seedUser();
    const fileId = await upload(user.id);
    const [target] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.estateId, team.id), eq(categories.name, "Meeting")));
    const rule = "Monthly invoices for council approval";
    let changed = false;
    await categorizeFile({
      fileId,
      extract: async () => ({ ...policy, kind: "other" }),
      ask: async ({ questions }) => {
        if (!changed) {
          changed = true;
          await db
            .update(categories)
            .set({
              filingRules: [rule],
            })
            .where(eq(categories.id, target.id));
        }
        return new Map([...questions].map(([id, q]) => [id, q.includes(rule) ? 0.99 : 0]));
      },
    });
    expect(await findCategoriesOf(fileId)).toEqual(["Meeting APPLIED AI"]);
    expect(await readActivity(user.id, fileId)).toContain("Added tags: Meeting");
  });

  it("links policy roles once across retries, honors a manual removal and clears automatic links on replacement", async () => {
    const { user, team } = await seedUser();
    const fileId = await upload(user.id);
    const check = async () =>
      await categorizeFile({ fileId, ask: policyScores, extract: async () => policy });
    await check();
    await check();
    const companies = await db.select().from(vendors).where(eq(vendors.estateId, team.id));
    expect(companies).toHaveLength(2);
    expect(await inspectFile(fileId)).toMatchObject({
      vendorId: companies.find((entry) => entry.uen === "201912345K")?.id,
      brokerId: companies.find((entry) => entry.name === "Alpine Brokers Pte Ltd")?.id,
      filingNotes: expect.stringContaining("SGD 250.00"),
    });
    await save(user.id, "file.update", { id: fileId, vendor: null });
    await check();
    expect((await inspectFile(fileId))?.vendorId).toBeNull();
    await replaceWithoutSample(user.id, fileId);
    expect(await inspectFile(fileId)).toMatchObject({
      brokerId: null,
      filingPattern: null,
      filingNotes: null,
    });
  });

  it("reuses an issuer by UEN in the same estate and keeps another estate’s directory separate", async () => {
    const first = await seedUser();
    const second = await seedUser();
    const initial = await submitPolicy(first.user.id, "Evergreen Insurance Pte Ltd");
    expect(initial).toEqual(expect.any(String));
    expect(await submitPolicy(first.user.id, "Evergreen Ins.")).toBe(initial);
    expect(await submitPolicy(second.user.id, "Evergreen Insurance Pte Ltd")).not.toBe(initial);
  });

  it("reuses a vendor’s prior name for a policy without a registration number", async () => {
    const { user, team } = await seedUser();
    const first = await upload(user.id);
    await categorizeFile({ fileId: first, ask: policyScores, extract: async () => policy });
    const [insurer] = await db
      .select()
      .from(vendors)
      .where(and(eq(vendors.estateId, team.id), eq(vendors.uen, "201912345K")));
    await db.insert(vendorAliases).values({
      vendorId: insurer.id,
      estateId: team.id,
      name: "Earlier Insurance Pte Ltd",
    });
    const next = await upload(user.id);
    await categorizeFile({
      fileId: next,
      ask: policyScores,
      extract: async () => ({
        ...policy,
        issuer: { name: "EARLIER INSURANCE PTE LTD", uen: null },
      }),
    });
    expect((await inspectFile(next))?.vendorId).toBe(insurer.id);
  });

  it("keeps uncertain and competing insurers out of the directory and rejects a different registration number", async () => {
    const { user, team } = await seedUser();
    const fileId = await upload(user.id);
    await categorizeFile({
      fileId,
      ask: policyScores,
      extract: async () => ({ ...policy, kind: "comparison" }),
    });
    await categorizeFile({
      fileId,
      ask: answerWith({ Insurance: 0.99 }),
      extract: async () => policy,
    });
    const directory = async () =>
      await db.select().from(vendors).where(eq(vendors.estateId, team.id));
    expect(await directory()).toHaveLength(0);
    const first = await upload(user.id);
    await categorizeFile({ fileId: first, ask: policyScores, extract: async () => policy });
    await categorizeFile({
      fileId,
      ask: policyScores,
      extract: async () => ({
        ...policy,
        issuer: { name: "Evergreen Insurance Pte Ltd", uen: "201912346K" },
      }),
    });
    expect((await inspectFile(fileId))?.vendorId).toBeNull();
    expect(await directory()).toHaveLength(2);
  });

  it("accepts a recheck only for the caller's own PDF", async () => {
    const { user } = await seedUser();
    const other = await seedUser();
    const id = await upload(user.id);
    turnOn({ Insurance: 0.98 });
    expect(await save(other.user.id, "file.recheck", { id })).toMatchObject({ ok: false });
    expect(await findCategoriesOf(id)).toEqual([]);
    expect(await save(user.id, "file.recheck", { id })).toMatchObject({ ok: true });
    expect(await findCategoriesOf(id)).toEqual(["Insurance APPLIED AI"]);
  });
  it("puts an upload in every category the AI is sure of, and marks the ones it isn't", async () => {
    const { user } = await seedUser();

    turnOn({ Finance: 0.94, Cleaning: 0.75, Lifts: 0.74, Security: 0.39 });

    expect(await findCategoriesOf(await upload(user.id))).toEqual([
      "Cleaning UNSURE AI",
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
    expect((await readActivity(user.id, fileId)).slice(1)).toEqual(["Added tags: Finance"]);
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

    expect((await readActivity(user.id, fileId)).slice(1)).toEqual(["Added tags: Lifts"]);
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
    expect((await readActivity(user.id, fileId)).join()).not.toContain("Added tags");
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

  it("is asked of every file of the estate, tagged ones too, and of no other's", async () => {
    const { user } = await seedUser();
    const { user: stranger } = await seedUser();

    turnOn({ Finance: 0.9 });

    const filed = await upload(user.id);

    // Finance scores nothing from here on, which must not take it off a file that has it.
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

    expect(await findCategoriesOf(filed)).toEqual(["Finance APPLIED AI", "R&R APPLIED AI"]);
    expect(await findCategoriesOf(strangers)).toEqual([]);
  });

  it("asks when its description changes, but not of a file someone took it off, nor when only its aliases change", async () => {
    const { user, team } = await seedUser();
    const kept = await upload(user.id);
    const refused = await upload(user.id);
    const lifts = await db.query.categories.findFirst({
      where: and(eq(categories.estateId, team.id), eq(categories.name, "Lifts")),
    });

    await setOnFile(user.id, kept, "Finance", true);
    await setOnFile(user.id, refused, "Lifts", false);
    turnOn({ Lifts: 0.9 });

    const tag = { id: lifts?.id, name: "Lifts", description: lifts?.description };

    await save(user.id, "category.update", { ...tag, aliases: ["Hoist"] });
    expect(await findCategoriesOf(kept)).toEqual(["Finance APPLIED PERSON"]);

    await save(user.id, "category.update", { ...tag, description: "Lift servicing" });
    expect(await findCategoriesOf(kept)).toEqual(["Finance APPLIED PERSON", "Lifts APPLIED AI"]);
    expect(await findCategoriesOf(refused)).toEqual(["Lifts REMOVED PERSON"]);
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

    await CHECK_FILES_FOR_CATEGORY_JOB_DEFINITION.handler({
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
      expect((await readActivity(user.id, id)).slice(1)).toEqual(["Added tags: R&R"]);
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

    turnOn({ Finance: 0.9, Cleaning: 0.88, Lifts: 0.5 });

    expect(await readActivity(user.id, await upload(user.id))).toEqual([
      "Casey Example uploaded it",
      "Added tags: Cleaning, Finance",
    ]);
  });

  it("says when no category fits, and not again when a new one doesn't either", async () => {
    const { user } = await seedUser({ name: "Casey Example" });

    turnOn({ Finance: 0.2 });

    const id = await upload(user.id);

    await save(user.id, "category.create", { name: "Parking", description: "Season parking" });

    expect(await readActivity(user.id, id)).toEqual([
      "Casey Example uploaded it",
      "The AI found no matching tags",
    ]);
  });

  it("doesn't name a category the AI isn't sure of", async () => {
    const { user } = await seedUser({ name: "Casey Example" });

    turnOn({ Lifts: 0.5 });

    expect(await readActivity(user.id, await upload(user.id))).toEqual([
      "Casey Example uploaded it",
      "The AI wasn’t sure of its tag",
    ]);
  });

  it("says when the AI had nothing to read", async () => {
    const { user } = await seedUser({ name: "Casey Example" });

    turnOn({ Finance: 0.9 });

    expect(await readActivity(user.id, await upload(user.id, null))).toEqual([
      "Casey Example uploaded it",
      "The AI couldn’t check its tags",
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
      "The AI couldn’t check its tags",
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
