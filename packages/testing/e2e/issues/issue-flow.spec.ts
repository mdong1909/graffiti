import { db } from "@db/client";
import { envelopeItems, issueFiles, issues, tenders } from "@db/schema/index";
import { seedPendingDocument, seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedTeamMember } from "@db/seed/teams";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { SIGNATURE_DISCLOSURE_VERSION } from "@graffiti/shared/constants/signature-disclosure.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq, sql } from "drizzle-orm";

import { newAnonymousApi } from "../fixtures/api-contexts";
import { apiSignin } from "../fixtures/authentication";
import { callFate } from "../fixtures/fate";
import { waitForHydration } from "../fixtures/hydration";
import { requestWhileHeld } from "../fixtures/races";
import { postSignRoute } from "../fixtures/signing";
import { expect, test } from "../fixtures/test";

test("[ISSUES]: a council member opens one and updates it with a photo, and it's still there after a reload", async ({
  page,
}) => {
  const { user: admin, team } = await seedUser({ name: "Admin Example" });
  const agent = await seedTeamMember({
    teamId: team.id,
    name: "Agent Example",
    role: TeamMemberRole.AGENT,
  });
  const council = await seedTeamMember({
    teamId: team.id,
    name: "Council Example",
    role: TeamMemberRole.COUNCIL,
  });

  await apiSignin({ page, email: council.email, redirectPath: "/issues" });
  await waitForHydration(page, "main h1");

  await page.getByRole("textbox", { name: "New issue" }).fill("Fix the pool gate");
  await expect(page.getByText(`Goes to ${admin.name}`)).toBeVisible();
  await page.keyboard.press("Enter");

  await page
    .getByRole("button", { name: /Fix the pool gate/ })
    .last()
    .click();

  const issue = page.getByRole("article", { name: "Fix the pool gate" });

  await issue.locator('input[type="file"]').setInputFiles({
    name: "Gate hinge.png",
    mimeType: "image/png",
    buffer: await page.screenshot(),
  });
  await issue.getByRole("textbox", { name: "Update" }).fill("The hinge broke this morning");
  await issue.getByRole("button", { name: "Post update" }).click();
  await expect(issue.getByRole("img", { name: "Gate hinge" })).toBeVisible();

  await issue.getByRole("button", { name: "Status: To do" }).click();
  await page.getByRole("menuitem", { name: "In progress" }).click();
  await issue.getByRole("button", { name: `Owner: ${admin.name}` }).click();
  await page.getByRole("menuitem", { name: agent.name ?? "" }).click();
  await expect(issue.getByText("Council Example started on it")).toBeVisible();

  await page.goto("/issues?issue=1");

  await expect(issue.getByText("The hinge broke this morning")).toBeVisible();
  await expect(issue.getByRole("button", { name: "Status: In progress" })).toBeVisible();
  await expect(issue.getByRole("button", { name: `Owner: ${agent.name}` })).toBeVisible();

  await page.goto("/");
  await waitForHydration(page, "main h1");

  const post = page.getByRole("article").filter({ hasText: "The hinge broke this morning" });

  await post.getByRole("textbox", { name: "Write a comment" }).fill("Someone comes tomorrow");
  await page.keyboard.press("Enter");
  await expect(post.getByRole("textbox")).toHaveValue("");
  await post.getByRole("link", { name: /Fix the pool gate.*started on it/ }).click();
  await expect(page).toHaveURL(/\/issues\?issue=1/);
  await expect(issue.getByText("Someone comes tomorrow")).toBeVisible();
});

test("[ISSUES]: a tender and a contract from the estate's own are linked, and show how they stand", async ({
  page,
}) => {
  const { user: admin, team } = await seedUser({ name: "Admin Example" });

  await seedPendingDocument(admin, team.id, ["signer@example.com"], {
    createDocumentOptions: {
      title: "Painting contract",
    },
  });
  await db.insert(tenders).values({
    teamId: team.id,
    createdById: admin.id,
    title: "Lobby painting",
    description: "Three lobbies",
    closesAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  await apiSignin({ page, email: admin.email, redirectPath: "/issues" });
  await waitForHydration(page, "main h1");

  await page.getByRole("textbox", { name: "New issue" }).fill("Choose a painter");
  await page.keyboard.press("Enter");
  await page
    .getByRole("button", { name: /Choose a painter/ })
    .last()
    .click();

  const issue = page.getByRole("article", { name: "Choose a painter" });
  const links = issue.getByRole("list", { name: "Tenders and contracts" });
  const link = async (words: string, name: string) => {
    await issue.getByRole("button", { name: "Link a tender or file" }).click();

    const dialog = page.getByRole("dialog");

    await dialog.getByRole("textbox", { name: "Search tenders and files" }).fill(words);
    await dialog.getByRole("button", { name }).click();
    await expect(links.getByText(name)).toBeVisible();
  };

  await link("lobby", "Lobby painting");
  await link("contract", "Painting contract");
  await expect(links.getByText("No bids")).toBeVisible();
  await expect(links.getByText("0 of 1 signed")).toBeVisible();

  await page.goto("/issues?issue=1");

  await expect(links.getByText("Painting contract")).toBeVisible();
  await links.getByRole("link", { name: "Lobby painting" }).click();
  await expect(page).toHaveURL(/\/tenders\?tender=/);
});

test("[ISSUES]: issues opened at once each get a number of their own", async ({ page }) => {
  const { user: admin } = await seedUser();
  const titles = ["Gate", "Lift", "Pool", "Lobby", "Drain", "Barrier"];

  await apiSignin({ page, email: admin.email, redirectPath: "/issues" });

  const opened = await Promise.all(
    titles.map(
      async (title) =>
        await callFate(page, {
          kind: "mutation",
          name: "issue.create",
          input: { title },
          select: ["number"],
        }),
    ),
  );
  const numbers = opened.map((result) => result.ok && result.data);

  expect(numbers).toHaveLength(titles.length);
  expect(numbers).toEqual(
    expect.arrayContaining([1, 2, 3, 4, 5, 6].map((number) => expect.objectContaining({ number }))),
  );
});

test("[ISSUES]: a contract refused as it's taken off an issue is no news to the issue", async () => {
  const { user: owner, team } = await seedUser();
  const { document, recipients } = await seedPendingDocumentWithFullFields({
    owner,
    teamId: team.id,
    recipients: [seedTestEmail()],
    fields: [],
  });
  const { fileId } = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, document.id),
    }),
    "envelope item",
  );
  const lastUpdateAt = new Date("2026-01-01T00:00:00Z");
  const [issue] = await db
    .insert(issues)
    .values({
      teamId: team.id,
      number: 1,
      title: "Choose a painter",
      createdById: owner.id,
      ownerId: owner.id,
      lastUpdateAt,
      createdAt: lastUpdateAt,
    })
    .returning();

  await db.insert(issueFiles).values({
    issueId: issue.id,
    fileId,
    createdAt: lastUpdateAt,
  });

  const anonymous = await newAnonymousApi();
  const response = await requestWhileHeld(
    sql`SELECT 1 FROM "Issue" WHERE "id" = ${issue.id} FOR UPDATE`,
    async () =>
      await postSignRoute(anonymous, recipients[0].token, "reject", {
        envelopeId: document.id,
        reason: "Wrong price",
        agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
      }),
    async (tx) => {
      await tx.delete(issueFiles).where(eq(issueFiles.issueId, issue.id));
    },
  );

  expect(response.ok()).toBe(true);
  expect(
    await db.query.issues.findFirst({
      where: eq(issues.id, issue.id),
    }),
  ).toMatchObject({ lastUpdateAt });
});

test("[ISSUES]: a phone shows no keys, even after someone types on it", async ({ page }) => {
  const { user } = await seedUser();
  const keys = page.locator("kbd");

  await apiSignin({ page, email: user.email, redirectPath: "/issues" });

  const line = page.getByRole("textbox", { name: "New issue" });

  await expect(keys.first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(keys).toHaveCount(0);

  await line.pressSequentially("Fix the pool gate");
  await line.press("Enter");
  await page.getByText("Fix the pool gate").first().click();
  await expect(page.getByRole("article")).toBeVisible();
  await expect(keys).toHaveCount(0);

  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.getByText("Sign Out")).toBeVisible();
  await expect(page.getByText("Keyboard shortcuts")).toHaveCount(0);
  await expect(keys).toHaveCount(0);
});
