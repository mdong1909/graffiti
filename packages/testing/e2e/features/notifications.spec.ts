import { db } from "@db/client";
import { notifications, recipients } from "@db/schema/index";
import { seedCompletedDocument, seedPendingDocument } from "@db/seed/documents";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { callFate } from "../fixtures/fate";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

test("[NOTIFICATIONS]: a new issue rings its owner's bell, which opens it and stays quiet after a reload", async ({
  page,
  browser,
}) => {
  const { user: admin, team } = await seedUser({ name: "Admin Example" });
  const council = await seedTeamMember({
    estateId: team.id,
    name: "Council Example",
    role: EstateMemberRole.COUNCIL,
  });
  const theirs = await browser.newContext();
  const theirPage = await theirs.newPage();

  await apiSignin({ page: theirPage, email: council.email, redirectPath: null });
  expect(
    await callFate(theirPage, {
      kind: "mutation",
      name: "issue.create",
      input: { title: "Fix the pool gate" },
      select: ["id"],
    }),
  ).toMatchObject({ ok: true });
  await theirs.close();

  await apiSignin({ page, email: admin.email, redirectPath: "/settings" });
  await waitForHydration(page, "main h1");

  await expect(page).toHaveTitle(/^\(1\) \S.* - Graffiti$/);

  const read = page.waitForResponse(
    (response) =>
      response.request().postData()?.includes("notifications.read") === true && response.ok(),
  );

  await page.getByRole("button", { name: "Notifications, 1 new" }).click();

  const list = page.getByRole("dialog", { name: "Notifications" });

  await expect(list.getByText("opened Fix the pool gate for you")).toBeVisible();
  await read;
  await expect(page).toHaveTitle(/^[^(].* - Graffiti$/);
  await list.getByRole("link", { name: /Fix the pool gate/ }).click();
  await expect(page.getByRole("article", { name: "Fix the pool gate" })).toBeVisible();

  await page.reload();
  await waitForHydration(page, "main h1");
  await expect(page.getByRole("button", { name: "Notifications", exact: true })).toBeVisible();
});

test("[NOTIFICATIONS]: the bell loads in the header a signer sees once they've signed", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const { id } = await seedCompletedDocument(user, team.id, [user.email]);
  const [{ token }] = await db.select().from(recipients).where(eq(recipients.envelopeId, id));

  await apiSignin({ page, email: user.email, redirectPath: `/sign/${token}/complete` });
  await waitForHydration(page, "main");
  await page.getByRole("button", { name: "Notifications", exact: true }).click();

  await expect(
    page.getByRole("dialog", { name: "Notifications" }).getByText("Nothing new."),
  ).toBeVisible();
});

test("[NOTIFICATIONS]: a contract that waits for someone leads to where they sign it", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const { id } = await seedPendingDocument(user, team.id, [user.email]);
  const [{ token }] = await db.select().from(recipients).where(eq(recipients.envelopeId, id));

  await db.update(recipients).set({ userId: user.id }).where(eq(recipients.envelopeId, id));

  await apiSignin({ page, email: user.email, redirectPath: "/settings" });
  await waitForHydration(page, "main h1");
  await page.getByRole("button", { name: "Notifications", exact: true }).click();
  await page
    .getByRole("region", { name: "Needs you" })
    .getByRole("link", { name: /Your turn to sign/ })
    .click();

  await expect(page).toHaveURL(`/sign/${token}`);
});

test("[NOTIFICATIONS]: opening a contract from its signing link reads that it's someone's turn", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const { id } = await seedPendingDocument(user, team.id, [user.email]);
  const [{ token }] = await db.select().from(recipients).where(eq(recipients.envelopeId, id));

  await db.update(recipients).set({ userId: user.id }).where(eq(recipients.envelopeId, id));
  await db.insert(notifications).values({
    estateId: team.id,
    userId: user.id,
    kind: "esignature.yourTurn",
    thingId: id,
    data: { title: "Lift contract" },
    at: new Date(Date.now() - 60_000),
  });

  await apiSignin({ page, email: user.email, redirectPath: `/sign/${token}` });

  await expect
    .poll(async () => {
      const [told] = await db.select().from(notifications).where(eq(notifications.thingId, id));

      return told.readAt;
    })
    .not.toBeNull();
});
