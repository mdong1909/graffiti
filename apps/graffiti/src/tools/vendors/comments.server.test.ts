import { newCommentId } from "@graffiti/shared/conversations/conversations.ts";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import { notifications } from "../../../db/schema/index";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../../server/fate/call-fate-as";
import { createVendor, deleteVendor } from "./change-vendor.server";
import { mergeVendors } from "./merge-vendors.server";

beforeAll(createTestDb);

const addVendor = async (adminId: number, name: string) =>
  await createVendor(adminId, { name, uen: null, categoryIds: [], contacts: [] });

const seedEstate = async () => {
  const { user: admin, team } = await seedUser({ name: "Admin Example" });
  const estateId = team.id;
  const vendorId = await addVendor(admin.id, "Example Lifts");

  return {
    admin,
    vendorId,
    agent: await seedTeamMember({
      estateId,
      name: "Agent Example",
      role: EstateMemberRole.AGENT,
    }),
    council: await seedTeamMember({
      estateId,
      name: "Council Example",
      role: EstateMemberRole.COUNCIL,
    }),
    contractor: await seedTeamMember({
      estateId,
      name: "Casey Example",
      role: EstateMemberRole.CONTRACTOR,
      vendorId,
    }),
  };
};

const mutate = async (userId: number, name: string, input: unknown) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: `conversation.${name}`,
    input,
    select: ["id"],
  });

const refusalOf = async (userId: number, name: string, input: unknown) =>
  refusalCodeOf(await mutate(userId, name, input));

type Said = {
  id?: string;
  parentId?: string;
};

const say = async (
  userId: number,
  vendorId: string,
  markdown: string,
  { id = newCommentId(), parentId }: Said = {},
) => {
  expect(
    await mutate(userId, "comment", {
      conversation: `vendor:${vendorId}`,
      id,
      markdown,
      parentId,
    }),
  ).toMatchObject({ ok: true });

  return id;
};

const ZPage = z.object({
  items: z.array(z.object({ node: z.object({ id: z.string(), markdown: z.string() }) })),
});

const ZConversation = z
  .object({
    comments: z.object({
      items: z.array(
        z.object({
          node: z.object({
            markdown: z.string(),
            canEdit: z.boolean(),
            canDelete: z.boolean(),
            replies: ZPage,
          }),
        }),
      ),
    }),
    reactions: z.array(z.object({ commentId: z.string(), emoji: z.string(), name: z.string() })),
    people: z.array(z.object({ name: z.string() })),
  })
  .nullable();

const ask = async (userId: number, vendorId: string) =>
  await callFateAs(userId, {
    kind: "query",
    name: "conversation",
    args: { key: `vendor:${vendorId}` },
    select: [
      "id",
      "comments.id",
      "comments.markdown",
      "comments.canEdit",
      "comments.canDelete",
      "comments.replies.id",
      "comments.replies.markdown",
      "reactions",
      "people",
    ],
  });

const read = async (userId: number, vendorId: string) => {
  const result = await ask(userId, vendorId);
  const conversation = ZConversation.parse(result.ok ? result.data : result.error);

  return (
    conversation && {
      ...conversation,
      comments: conversation.comments.items.map(({ node }) => ({
        ...node,
        replies: node.replies.items.map((reply) => reply.node.markdown),
      })),
    }
  );
};

const wordsOf = async (userId: number, vendorId: string) =>
  (await read(userId, vendorId))?.comments.map(({ markdown }) => markdown);

const toldOf = async (userId: number, thingId: string) => {
  const rows = await db
    .select({
      kind: notifications.kind,
    })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.thingId, thingId)));

  return rows.map(({ kind }) => kind).sort();
};

describe("a vendor's comments", () => {
  it("are read newest first, with replies the earliest first", async () => {
    const { agent, council, vendorId } = await seedEstate();
    const first = await say(agent.id, vendorId, "First");

    await say(council.id, vendorId, "Second");
    await say(council.id, vendorId, "Reply one", { parentId: first });
    await say(agent.id, vendorId, "Reply two", { parentId: first });

    expect((await read(council.id, vendorId))?.comments).toMatchObject([
      { markdown: "Second", replies: [], canEdit: true, canDelete: true },
      {
        markdown: "First",
        replies: ["Reply one", "Reply two"],
        canEdit: false,
        canDelete: false,
      },
    ]);
  });

  it("are kept from the vendor's own contractors", async () => {
    const { agent, contractor, vendorId } = await seedEstate();
    const id = await say(agent.id, vendorId, "They are slow to answer");

    expect(JSON.stringify(await ask(contractor.id, vendorId))).not.toContain("slow");
    expect(
      JSON.stringify(
        await callFateAs(contractor.id, {
          kind: "byId",
          type: "Comment",
          ids: [id],
          select: ["id", "markdown"],
        }),
      ),
    ).not.toContain("slow");
    expect(
      await refusalOf(contractor.id, "comment", {
        conversation: `vendor:${vendorId}`,
        id: newCommentId(),
        markdown: "Hello",
      }),
    ).toBe(AppErrorCode.UNAUTHORIZED);
    expect((await read(agent.id, vendorId))?.people.map(({ name }) => name)).not.toContain(
      "Casey Example",
    );
  });

  it("are kept from another estate, which can't change them either", async () => {
    const { agent, vendorId } = await seedEstate();
    const { admin: stranger } = await seedEstate();
    const id = await say(agent.id, vendorId, "Ours");

    expect(await read(stranger.id, vendorId)).toBeNull();
    expect(
      await callFateAs(stranger.id, {
        kind: "byId",
        type: "Comment",
        ids: [id],
        select: ["id", "markdown"],
      }),
    ).not.toMatchObject({ data: [{ markdown: "Ours" }] });
    expect(
      await refusalOf(stranger.id, "comment", {
        conversation: `vendor:${vendorId}`,
        id: newCommentId(),
        markdown: "Theirs",
      }),
    ).toBe(AppErrorCode.NOT_FOUND);
    expect(await refusalOf(stranger.id, "delete", { id })).toBe(AppErrorCode.NOT_FOUND);
    expect(await refusalOf(stranger.id, "react", { id, emoji: "👍", isOn: true })).toBe(
      AppErrorCode.NOT_FOUND,
    );
    expect(await wordsOf(agent.id, vendorId)).toEqual(["Ours"]);
  });

  it("are saved once when sent twice, and never over someone else's", async () => {
    const { agent, council, vendorId } = await seedEstate();
    const id = await say(agent.id, vendorId, "Once");

    await say(agent.id, vendorId, "Once", { id });

    expect(
      await refusalOf(council.id, "comment", {
        conversation: `vendor:${vendorId}`,
        id,
        markdown: "Over it",
      }),
    ).toBe(AppErrorCode.UNAUTHORIZED);
    expect(await wordsOf(agent.id, vendorId)).toEqual(["Once"]);
  });

  it("take no reply to a reply, nor to a comment on another vendor", async () => {
    const { admin, agent, vendorId } = await seedEstate();
    const other = await addVendor(admin.id, "Example Pools");
    const comment = await say(agent.id, vendorId, "Comment");
    const reply = await say(agent.id, vendorId, "Reply", { parentId: comment });
    const answer = async (vendor: string, parentId: string) =>
      await refusalOf(agent.id, "comment", {
        conversation: `vendor:${vendor}`,
        id: newCommentId(),
        markdown: "Answer",
        parentId,
      });

    expect(await answer(vendorId, reply)).toBe(AppErrorCode.NOT_FOUND);
    expect(await answer(other, comment)).toBe(AppErrorCode.NOT_FOUND);
  });

  it("let only the writer edit one, and only the writer or an admin delete it", async () => {
    const { admin, agent, council, vendorId } = await seedEstate();
    const id = await say(agent.id, vendorId, "Before");

    expect(await refusalOf(admin.id, "edit", { id, markdown: "Changed" })).toBe(
      AppErrorCode.UNAUTHORIZED,
    );
    expect(await refusalOf(council.id, "delete", { id })).toBe(AppErrorCode.UNAUTHORIZED);
    expect(await mutate(agent.id, "edit", { id, markdown: "After" })).toMatchObject({ ok: true });
    expect(await wordsOf(council.id, vendorId)).toEqual(["After"]);

    expect(await mutate(admin.id, "delete", { id })).toMatchObject({ ok: true });
    expect(await wordsOf(council.id, vendorId)).toEqual([]);
  });

  it("keep one of each reaction from a person, until they take it back", async () => {
    const { agent, council, vendorId } = await seedEstate();
    const id = await say(agent.id, vendorId, "Good work");
    const react = async (isOn: boolean) =>
      await mutate(council.id, "react", { id, emoji: "👍", isOn });

    await react(true);
    await react(true);

    expect((await read(agent.id, vendorId))?.reactions).toEqual([
      { commentId: id, emoji: "👍", name: "Council Example" },
    ]);
    expect(await toldOf(agent.id, vendorId)).toEqual(["vendors.commentReacted"]);

    await react(false);

    expect((await read(agent.id, vendorId))?.reactions).toEqual([]);
    expect(await toldOf(agent.id, vendorId)).toEqual([]);
  });

  it("tell whoever is tagged and whoever commented before, once each, until they're deleted", async () => {
    const { admin, agent, contractor, council, vendorId } = await seedEstate();

    await say(agent.id, vendorId, "Who knows them?");

    const id = await say(admin.id, vendorId, "@Council Example does, and @Casey Example too");

    expect(await toldOf(agent.id, vendorId)).toEqual(["vendors.commented"]);
    expect(await toldOf(council.id, vendorId)).toEqual(["vendors.mentioned"]);
    expect(await toldOf(contractor.id, vendorId)).toEqual([]);
    expect(await toldOf(admin.id, vendorId)).toEqual([]);

    await mutate(admin.id, "delete", { id });

    expect(await toldOf(agent.id, vendorId)).toEqual([]);
    expect(await toldOf(council.id, vendorId)).toEqual([]);
  });

  it("move with their notifications to the vendor it's merged into", async () => {
    const { admin, agent, council } = await seedEstate();
    const keptId = await addVendor(admin.id, "Example Pools");
    const mergedId = await addVendor(admin.id, "Example Pools Pte Ltd");

    await say(agent.id, mergedId, "@Council Example look at this");
    await mergeVendors(admin.id, { id: keptId, mergedId });

    expect(await wordsOf(council.id, keptId)).toEqual(["@Council Example look at this"]);
    expect(await toldOf(council.id, keptId)).toEqual(["vendors.mentioned"]);
  });

  it("keep the vendor from being deleted", async () => {
    const { admin, agent, vendorId } = await seedEstate();

    await say(agent.id, vendorId, "Remember them");

    await expect(deleteVendor(admin.id, vendorId)).rejects.toMatchObject({
      code: AppErrorCode.INVALID_REQUEST,
    });
    expect(await wordsOf(agent.id, vendorId)).toEqual(["Remember them"]);
  });
});
