import type { AskGemma } from "@graffiti/server/ai/gemma.ts";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { tagVersion } from "@graffiti/shared/tags/administration.ts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import { categories, fileCategories, files } from "../../../db/schema/index";
import { seedFile } from "../../../db/seed/files";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { assertFound } from "../../../db/seed/utils";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { createCategory, findCategories } from "./categories.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const seedEstate = async () => {
  const { user: owner, team } = await seedUser();
  const agent = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.AGENT });
  const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });
  const { id: fileId } = await seedFile({ estateId: team.id });

  const idOf = async (name: string) =>
    assertFound(
      await db.query.categories.findFirst({
        where: and(eq(categories.estateId, team.id), eq(categories.name, name)),
      }),
      name,
    ).id;

  return { owner, agent, council, team, fileId, idOf };
};

const setOnFile = async (
  userId: number,
  id: string,
  { add = [], remove = [] }: { add?: Array<string>; remove?: Array<string> },
) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "file.setCategories",
    input: { id, add, remove },
    select: ["id", "categories"],
  });

const save = async (userId: number, name: "create" | "update", input: object) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: `category.${name}`,
    input,
    select: ["id", "name", "description"],
  });

const findDecisions = async (fileId: string) =>
  await db
    .select({
      categoryId: fileCategories.categoryId,
      status: fileCategories.status,
      setBy: fileCategories.setBy,
    })
    .from(fileCategories)
    .where(eq(fileCategories.fileId, fileId));

const version = async (id: string) =>
  tagVersion((await db.select().from(categories).where(eq(categories.id, id)))[0]);

const describePool: AskGemma = async ({ answer }) =>
  answer.parse({
    description: "Pool upkeep and safety",
    aliases: ["Swimming pool", "Elevator"],
  });

const RR = { name: "R&R", description: "The repairs and repainting project" };

describe("a file's categories", () => {
  it("can be several, set by council and visible to an agent", async () => {
    const { agent, council, fileId, idOf } = await seedEstate();

    expect(
      await setOnFile(council.id, fileId, { add: [await idOf("Lifts"), await idOf("Finance")] }),
    ).toMatchObject({
      ok: true,
      data: { categories: ["Finance", "Lifts"] },
    });

    expect(
      await callFateAs(agent.id, {
        kind: "query",
        name: "files",
        select: ["files.categories", "categories.name"],
      }),
    ).toMatchObject({
      data: {
        files: {
          items: [{ node: { categories: ["Finance", "Lifts"] } }],
        },
      },
    });
  });

  it("remembers one a person took off, and leaves the AI's others as the AI's", async () => {
    const { owner, fileId, idOf } = await seedEstate();
    const [lifts, finance] = [await idOf("Lifts"), await idOf("Finance")];

    await db.insert(fileCategories).values(
      [lifts, finance].map((categoryId) => ({
        fileId,
        categoryId,
        status: "APPLIED" as const,
        setBy: "AI" as const,
      })),
    );

    expect(await setOnFile(owner.id, fileId, { remove: [finance] })).toMatchObject({
      data: { categories: ["Lifts"] },
    });
    expect(await findDecisions(fileId)).toEqual(
      expect.arrayContaining([
        { categoryId: lifts, status: "APPLIED", setBy: "AI" },
        { categoryId: finance, status: "REMOVED", setBy: "PERSON" },
      ]),
    );
  });

  it("refuses another estate's file or category, and a file in the trash", async () => {
    const { owner, fileId, idOf } = await seedEstate();
    const other = await seedEstate();
    const lifts = await idOf("Lifts");

    expect(refusalCodeOf(await setOnFile(owner.id, other.fileId, { add: [lifts] }))).toBe(
      AppErrorCode.NOT_FOUND,
    );
    expect(
      refusalCodeOf(
        await setOnFile(owner.id, fileId, { add: [lifts, await other.idOf("Finance")] }),
      ),
    ).toBe(AppErrorCode.NOT_FOUND);

    await db
      .update(files)
      .set({ signedAt: null, deletedAt: new Date(), deletedById: owner.id })
      .where(eq(files.id, fileId));

    expect(refusalCodeOf(await setOnFile(owner.id, fileId, { add: [lifts] }))).toBe(
      AppErrorCode.NOT_FOUND,
    );
    expect([...(await findDecisions(fileId)), ...(await findDecisions(other.fileId))]).toEqual([]);
  });
});

describe("the list of categories", () => {
  it("takes a new one from an agent, and a file keeps one that is renamed", async () => {
    const { agent, fileId } = await seedEstate();
    const created = await save(agent.id, "create", RR);

    expect(created).toMatchObject({ ok: true, data: RR });

    const { id } = assertFound(
      await db.query.categories.findFirst({
        where: eq(categories.name, RR.name),
      }),
      RR.name,
    );

    await setOnFile(agent.id, fileId, { add: [id] });
    await save(agent.id, "update", { id, ...RR, name: "Repairs and repainting" });

    expect(await setOnFile(agent.id, fileId, {})).toMatchObject({
      data: { categories: ["Repairs and repainting"] },
    });
  });

  it("needs only a name for a new one, and fills in the rest", async () => {
    const { owner, team, idOf } = await seedEstate();
    await createCategory(owner.id, { name: "Pool" }, describePool);

    const added = (await findCategories(team.id)).find(({ name }) => name === "Pool");

    // An elevator is another name for the estate's lifts.
    expect(added).toMatchObject({
      description: "Pool upkeep and safety",
      aliases: ["Swimming pool"],
      color: "blue",
    });

    // The AI is off in this server.
    expect(await save(owner.id, "create", { name: "Gym" })).toMatchObject({
      ok: true,
      data: { description: "Documents about Gym" },
    });
    expect(await save(owner.id, "update", { id: await idOf("Gym"), name: "Gyms" })).toMatchObject({
      ok: false,
    });
  });

  it("refuses a taken name without asking the AI", async () => {
    const { owner } = await seedEstate();
    let isAsked = false;
    const ask: AskGemma = async () => {
      isAsked = true;
      throw new Error("Asked");
    };

    await expect(createCategory(owner.id, { name: "elevator" }, ask)).rejects.toMatchObject({
      code: AppErrorCode.ALREADY_EXISTS,
    });
    expect(isAsked).toBe(false);
  });

  it("refuses a name that is taken, however it is typed, and an empty description", async () => {
    const { owner, idOf } = await seedEstate();

    expect(refusalCodeOf(await save(owner.id, "create", { ...RR, name: "lifts" }))).toBe(
      AppErrorCode.ALREADY_EXISTS,
    );
    expect(
      refusalCodeOf(
        await save(owner.id, "update", { id: await idOf("Finance"), ...RR, name: "LIFTS" }),
      ),
    ).toBe(AppErrorCode.ALREADY_EXISTS);
    expect(await save(owner.id, "create", { ...RR, description: " " })).toMatchObject({
      ok: false,
    });
  });

  it("lets council create categories and refuses changes from another estate", async () => {
    const { council, idOf } = await seedEstate();
    const other = await seedEstate();
    const id = await idOf("Lifts");

    expect(await save(council.id, "create", RR)).toMatchObject({ ok: true });
    expect(refusalCodeOf(await save(other.owner.id, "update", { id, ...RR }))).toBe(
      AppErrorCode.NOT_FOUND,
    );
    expect(await idOf("Lifts")).toBe(id);
  });
});

describe("tag administration", () => {
  it("keeps an applied tag when its duplicate was taken off, redirects names, and refuses stale, foreign and non-admin merges", async () => {
    const { owner, agent, fileId, idOf } = await seedEstate();
    const other = await seedEstate();
    const from = await idOf("Lifts");
    const to = await idOf("Finance");
    const [source, target] = await Promise.all(
      [from, to].map(
        async (id) => (await db.select().from(categories).where(eq(categories.id, id)))[0],
      ),
    );
    const merge = async (userId: number, sourceVersion = tagVersion(source)) =>
      await callFateAs(userId, {
        kind: "mutation",
        name: "category.merge",
        input: { from, to, sourceVersion, targetVersion: tagVersion(target) },
        select: ["id", "aliases"],
      });
    await setOnFile(owner.id, fileId, { remove: [from] });
    await db.insert(fileCategories).values({
      fileId,
      categoryId: to,
      status: "APPLIED",
      setBy: "AI",
    });
    expect(refusalCodeOf(await merge(agent.id))).toBe(AppErrorCode.UNAUTHORIZED);
    expect(refusalCodeOf(await merge(other.owner.id))).toBe(AppErrorCode.NOT_FOUND);
    expect(refusalCodeOf(await merge(owner.id, "old"))).toBe(AppErrorCode.INVALID_REQUEST);
    expect(await merge(owner.id)).toMatchObject({
      ok: true,
      data: { id: to, aliases: expect.arrayContaining(["Lifts", "Elevator"]) },
    });
    expect(await findDecisions(fileId)).toEqual([
      { categoryId: to, setBy: "AI", status: "APPLIED" },
    ]);
    expect(await db.select().from(categories).where(eq(categories.id, from))).toEqual([]);
  });
  it.each(["UNSURE", null] as const)(
    "carries a removal over to a tag that is %s on the file",
    async (status) => {
      const { owner, fileId, idOf } = await seedEstate();
      const from = await idOf("Lifts");
      const to = await idOf("Finance");
      await setOnFile(owner.id, fileId, { remove: [from] });
      if (status) {
        await db.insert(fileCategories).values({ fileId, categoryId: to, status, setBy: "AI" });
      }
      expect(
        await callFateAs(owner.id, {
          kind: "mutation",
          name: "category.merge",
          input: { from, to, sourceVersion: await version(from), targetVersion: await version(to) },
          select: ["id"],
        }),
      ).toMatchObject({ ok: true });
      expect(await findDecisions(fileId)).toEqual([
        { categoryId: to, setBy: "PERSON", status: "REMOVED" },
      ]);
    },
  );
  it("keeps the destination decision when two people disagree", async () => {
    const { owner, council, fileId, idOf } = await seedEstate();
    const from = await idOf("Finance");
    const to = await idOf("Meeting");
    await setOnFile(owner.id, fileId, { add: [from] });
    await setOnFile(council.id, fileId, { remove: [to] });
    expect(
      await callFateAs(owner.id, {
        kind: "mutation",
        name: "category.merge",
        input: { from, to, sourceVersion: await version(from), targetVersion: await version(to) },
        select: ["id"],
      }),
    ).toMatchObject({ ok: true, data: { id: to } });
    expect(await findDecisions(fileId)).toEqual([
      { categoryId: to, setBy: "PERSON", status: "REMOVED" },
    ]);
  });
  it("prevents alias collisions and refuses undo after a newer edit", async () => {
    const { owner, idOf } = await seedEstate();
    const id = await idOf("Finance");
    const update = async (alias: string) =>
      await save(owner.id, "update", {
        id,
        name: "Finance",
        description: "Money",
        aliases: [alias],
      });
    expect(refusalCodeOf(await update("eLEVATOR"))).toBe(AppErrorCode.ALREADY_EXISTS);
    expect(await update("Budget review")).toMatchObject({ ok: true });
    expect(refusalCodeOf(await save(owner.id, "create", { ...RR, name: "Budget   REVIEW" }))).toBe(
      AppErrorCode.ALREADY_EXISTS,
    );
    const undo = async () =>
      await callFateAs(owner.id, {
        kind: "mutation",
        name: "category.restoreAliases",
        input: { id, expected: ["Budget review"], aliases: [] },
        select: ["aliases"],
      });
    expect(await undo()).toMatchObject({ ok: true, data: { aliases: [] } });
    await update("Accounts");
    expect(refusalCodeOf(await undo())).toBe(AppErrorCode.INVALID_REQUEST);
  });
});

describe("estate filing rule approval", () => {
  it("rejects non-admin writes, stale approval and cross-estate review, and records one explicit approval", async () => {
    const { user, team } = await seedUser();
    const other = await seedUser();
    const agent = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.AGENT });
    const [tag] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.estateId, team.id), eq(categories.name, "Finance")));
    const pattern = "Monthly table of consolidated supplier invoices";
    const edit = {
      id: tag.id,
      name: tag.name,
      description: tag.description,
      filingRules: [pattern],
    };
    expect(refusalCodeOf(await save(agent.id, "update", edit))).toBe(AppErrorCode.UNAUTHORIZED);
    expect(refusalCodeOf(await save(agent.id, "create", { ...RR, filingRules: [pattern] }))).toBe(
      AppErrorCode.UNAUTHORIZED,
    );
    for (let i = 0; i < 5; i++) {
      const file = await seedFile({ estateId: team.id });
      await db
        .update(files)
        .set({
          filingPattern: pattern,
          tagFingerprint: "document" + i,
        })
        .where(eq(files.id, file.id));
      await setOnFile(i % 2 ? agent.id : user.id, file.id, { add: [tag.id] });
      await db
        .update(fileCategories)
        .set({
          decidedAt: new Date(Date.now() - i * 86_400_000),
        })
        .where(eq(fileCategories.fileId, file.id));
    }
    const view = await callFateAs(user.id, {
      kind: "query",
      name: "tagOverview",
      select: ["proposals"],
    });
    expect(view).toMatchObject({
      ok: true,
      data: { proposals: [{ pattern, count: 5, reviewers: 2 }] },
    });
    expect(
      await callFateAs(agent.id, { kind: "query", name: "tagOverview", select: ["proposals"] }),
    ).toMatchObject({ data: { proposals: [] } });
    const { proposals } = view.ok
      ? z
          .object({
            proposals: z.array(
              z.object({
                token: z.string(),
              }),
            ),
          })
          .parse(view.data)
      : { proposals: [] };
    const review = async (actor: number, token = proposals[0].token) =>
      await callFateAs(actor, {
        kind: "mutation",
        name: "category.reviewRule",
        input: { id: tag.id, token, approve: true },
        select: ["filingRules"],
      });
    expect(refusalCodeOf(await review(agent.id))).toBe(AppErrorCode.UNAUTHORIZED);
    expect((await review(other.user.id)).ok).toBe(false);
    expect((await review(user.id, "a".repeat(128))).ok).toBe(false);
    expect(await db.query.categories.findFirst({ where: eq(categories.id, tag.id) })).toMatchObject(
      { filingRules: [] },
    );
    expect(await review(user.id)).toMatchObject({ ok: true, data: { filingRules: [pattern] } });
    expect((await review(user.id)).ok).toBe(false);
  });
});

const readColors = async (estateId: number) => {
  const rows = await db.select().from(categories).where(eq(categories.estateId, estateId));

  return new Map(rows.map(({ name, color }) => [name, color]));
};

describe("a tag's color", () => {
  it("is one the fewest tags have, unless someone picks it, and stays when the tag is renamed", async () => {
    const { owner, team, idOf } = await seedEstate();

    // Two of the tags an estate starts with are cyan, and every other color has one.
    expect(await save(owner.id, "create", RR)).toMatchObject({ ok: true });
    expect(
      await save(owner.id, "create", { name: "Pool", description: "The pool", color: "teal" }),
    ).toMatchObject({ ok: true });
    expect(await save(owner.id, "create", { name: "Gym", description: "The gym" })).toMatchObject({
      ok: true,
    });
    expect(
      await save(owner.id, "update", {
        id: await idOf("Pool"),
        name: "Pools",
        description: "Both pools",
      }),
    ).toMatchObject({ ok: true });

    const colors = await readColors(team.id);

    expect(colors.get("R&R")).toBe("blue");
    expect(colors.get("Pools")).toBe("teal");
    expect(colors.get("Gym")).toBe("lime");
  });

  it("can't be one that means something else on a file", async () => {
    const { owner } = await seedEstate();

    expect(await save(owner.id, "create", { ...RR, color: "red" })).toMatchObject({ ok: false });
  });
});
