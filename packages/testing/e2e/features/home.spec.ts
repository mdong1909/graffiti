import { db } from "@db/client";
import { events, feedPostEvents, feedPosts } from "@db/schema/index";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import type { Page } from "@playwright/test";
import { sql } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { callFate } from "../fixtures/fate";
import type { FateResult } from "../fixtures/fate";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

const seedEstate = async () => {
  const { user: admin, team } = await seedUser({ name: "Admin Example" });
  const council = await seedTeamMember({
    estateId: team.id,
    name: "Council Example",
    role: EstateMemberRole.COUNCIL,
  });

  return { admin, council, team };
};

const NOW = sql`clock_timestamp() at time zone 'UTC'`;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** What `recordEvent` writes for a new version of a file. */
const reportFile = async (
  tx: Tx,
  { estateId, actorId, title }: { estateId: number; actorId: number; title: string },
) => {
  const thingId = `file_${title}`;
  const [event] = await tx
    .insert(events)
    .values({
      estateId,
      kind: "files.replaced",
      actorId,
      actorName: "Admin Example",
      thingType: "file",
      thingId,
      data: { title },
      createdAt: NOW,
    })
    .returning();
  const [post] = await tx
    .insert(feedPosts)
    .values({
      estateId,
      key: `file:${thingId}`,
      thingType: "file",
      thingId,
      activeAt: event.createdAt,
      activeById: actorId,
    })
    .returning();

  await tx.insert(feedPostEvents).values({ eventId: event.id, postId: post.id });

  return post.id;
};

const readFeed = async (page: Page) =>
  await callFate(page, {
    kind: "query",
    name: "feed",
    select: ["loadedAt", "newCount"],
  });

const getLoadedAt = (result: FateResult) =>
  result.ok && typeof result.data === "object" && result.data !== null && "loadedAt" in result.data
    ? result.data.loadedAt
    : null;

test("[HOME]: the bell opens the post it's about, before newer ones", async ({ page, browser }) => {
  const { admin, council, team } = await seedEstate();
  const about = { estateId: team.id, actorId: admin.id };
  const [oldest] = await db.transaction(async (tx) => {
    const ids = [];

    // More than home loads at once.
    for (let index = 0; index < 25; index += 1) {
      ids.push(await reportFile(tx, { ...about, title: `Plan ${index}` }));
    }

    return ids;
  });
  const theirs = await browser.newContext();
  const theirPage = await theirs.newPage();

  await apiSignin({ page: theirPage, email: council.email, redirectPath: null });
  expect(
    await callFate(theirPage, {
      kind: "mutation",
      name: "feedPost.react",
      input: { id: oldest, emoji: "🎉", isOn: true },
      select: ["id"],
    }),
  ).toMatchObject({ ok: true });
  await theirs.close();

  await apiSignin({ page, email: admin.email, redirectPath: "/" });
  await waitForHydration(page, "main h1");

  const posts = page.getByRole("region", { name: "Activity" }).getByRole("article");

  await expect(posts.first()).toContainText("Plan 24");
  await page.getByRole("button", { name: "Notifications, 1 new" }).click();
  await page
    .getByRole("dialog", { name: "Notifications" })
    .getByRole("link", { name: /Plan 0/ })
    .click();

  await expect(page).toHaveURL(`/?post=${oldest}`);
  await expect(posts.first()).toContainText("Plan 0");
  await expect(posts.nth(1)).toContainText("Plan 24");

  await page.reload();
  await expect(posts.first()).toContainText("Plan 0");
});

test("[HOME]: what was still being saved as someone read home is new to them after", async ({
  page,
}) => {
  const { admin, council, team } = await seedEstate();

  await apiSignin({ page, email: council.email, redirectPath: null });

  const during = await db.transaction(async (tx) => {
    await reportFile(tx, { estateId: team.id, actorId: admin.id, title: "Lift contract" });

    return await readFeed(page);
  });

  expect(
    await callFate(page, {
      kind: "mutation",
      name: "feed.read",
      input: { upTo: getLoadedAt(during) },
      select: ["id"],
    }),
  ).toMatchObject({ ok: true });

  expect(await readFeed(page)).toMatchObject({ data: { newCount: 1 } });
});
