import { db } from "@db/client";
import { envelopeItems, issueFiles, issues, tenders, vendors } from "@db/schema/index";
import { seedPendingDocument, seedPendingDocumentWithFullFields } from "@db/seed/documents";
import { seedTeamMember } from "@db/seed/teams";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { SIGNATURE_DISCLOSURE_VERSION } from "@graffiti/shared/constants/signature-disclosure.ts";
import { EstateMemberRole, SuggestionStatus } from "@graffiti/shared/records/enums.ts";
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
    estateId: team.id,
    name: "Agent Example",
    role: EstateMemberRole.AGENT,
  });
  const council = await seedTeamMember({
    estateId: team.id,
    name: "Council Example",
    role: EstateMemberRole.COUNCIL,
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
  await expect(issue.getByText(`Now with ${agent.name}`, { exact: false })).toBeVisible();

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

  await page.getByRole("textbox", { name: "New issue" }).fill("Weekly updates");
  await page.keyboard.press("Enter");
  await page
    .getByRole("button", { name: /Weekly updates/ })
    .last()
    .click();

  const updates = page.getByRole("article", { name: "Weekly updates" });
  const update = updates.getByRole("textbox", { name: "Update" });

  await update.pressSequentially("Fixed #gate");
  await expect(page.getByRole("option", { name: /Fix the pool gate/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(update).toHaveValue("Fixed #1\u00A0Fix\u00A0the\u00A0pool\u00A0gate ");
  await updates.getByRole("button", { name: "Post update" }).click();
  await updates.getByRole("link", { name: /#1.*Fix the pool gate/ }).click();
  await expect(
    issue.getByRole("list", { name: "Mentioned in" }).getByText("Weekly updates"),
  ).toBeVisible();
});

test("[ISSUES]: a photo dropped on the open issue is attached to it, and is in Files", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await db.insert(issues).values({
    estateId: team.id,
    number: 1,
    title: "Lobby tiles",
    createdById: user.id,
    ownerId: user.id,
    lastUpdateAt: new Date(),
    createdAt: new Date(),
  });

  await apiSignin({ page, email: user.email, redirectPath: "/issues?issue=1" });
  await waitForHydration(page, "main h1");

  const issue = page.getByRole("article", { name: "Lobby tiles" });
  const photo = (await page.screenshot()).toString("base64");
  const dataTransfer = await page.evaluateHandle((content) => {
    const transfer = new DataTransfer();
    const bytes = Uint8Array.from(atob(content), (char) => char.charCodeAt(0));

    transfer.items.add(new File([bytes], "Cracked tile.png", { type: "image/png" }));

    return transfer;
  }, photo);

  await issue.dispatchEvent("dragover", { dataTransfer });
  await expect(page.getByText("Drop to attach 1 file to #1")).toBeVisible();
  await issue.dispatchEvent("drop", { dataTransfer });
  await expect(issue.getByRole("link", { name: "Cracked tile" })).toBeVisible();

  await page.getByRole("link", { name: "Show files" }).click();
  await expect(page.getByRole("article", { name: "Cracked tile" })).toBeVisible();

  await page.goto("/issues?issue=1");
  await expect(issue.getByRole("link", { name: "Cracked tile" })).toBeVisible();
});

test("[ISSUES]: an issue shared with a vendor is theirs to work on until it's stopped", async ({
  page,
  browser,
}) => {
  const { user: admin, team } = await seedUser({ name: "Admin Example" });
  const [vendor] = await db
    .insert(vendors)
    .values({
      estateId: team.id,
      name: "Example Consultants",
      status: SuggestionStatus.APPROVED,
    })
    .returning();
  const contractor = await seedTeamMember({
    estateId: team.id,
    name: "Casey Example",
    role: EstateMemberRole.CONTRACTOR,
    vendorId: vendor.id,
  });

  await db.insert(issues).values({
    estateId: team.id,
    number: 1,
    title: "Lobby tiles",
    createdById: admin.id,
    ownerId: admin.id,
    lastUpdateAt: new Date(),
    createdAt: new Date(),
  });

  await apiSignin({ page, email: admin.email, redirectPath: "/issues?issue=1" });
  await waitForHydration(page, "main h1");

  const issue = page.getByRole("article", { name: "Lobby tiles" });

  await issue.getByRole("button", { name: "Share with a vendor" }).click();
  await page.getByRole("menuitem", { name: "Example Consultants" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Share", exact: true }).click();
  await expect(issue.getByText("Example Consultants can see this")).toBeVisible();

  const context = await browser.newContext({
    viewport: {
      width: 390,
      height: 844,
    },
  });
  const theirs = await context.newPage();

  await apiSignin({ page: theirs, email: contractor.email });
  await expect(theirs).toHaveURL("/");
  await waitForHydration(theirs, "main section");
  await theirs.getByRole("link", { name: "Issues" }).first().click();
  await expect(theirs).toHaveURL(/\/issues$/);
  await theirs.getByRole("button", { name: /Lobby tiles.*#1/ }).click();

  const shared = theirs.getByRole("article", { name: "Lobby tiles" });

  await shared.locator('input[type="file"]').setInputFiles({
    name: "Lobby floor.png",
    mimeType: "image/png",
    buffer: await theirs.screenshot(),
  });
  await shared.getByRole("textbox", { name: "Update" }).fill("Half of the tiles are in");
  await shared.getByRole("button", { name: "Post update" }).click();
  await expect(shared.getByRole("img", { name: "Lobby floor" })).toBeVisible();

  await theirs.getByRole("link", { name: "Files", exact: true }).last().click();
  await expect(theirs.getByRole("article", { name: "Lobby floor" })).toBeVisible();

  await theirs.getByRole("link", { name: "Graffiti, Home" }).click();
  await expect(theirs).toHaveURL("/");
  await expect(theirs.getByText("Half of the tiles are in")).toBeVisible();

  await theirs.getByRole("combobox", { name: "Search" }).fill("lobby");
  await expect(theirs.getByRole("option", { name: /Lobby tiles/ })).toBeVisible();
  await theirs.getByRole("option", { name: /Show all results/ }).click();
  await expect(theirs.getByRole("heading", { name: "2 results for “lobby”" })).toBeVisible();

  // The first is among its vendors, the second under Shared with.
  await issue.getByRole("button", { name: "Example Consultants" }).nth(1).click();
  await page.getByRole("button", { name: "Stop sharing with Example Consultants" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Stop sharing" }).click();
  await expect(issue.getByText("Example Consultants can see this")).toBeHidden();

  await theirs.goto("/issues?issue=1");
  await expect(theirs.getByText("No issues yet")).toBeVisible();
  await expect(theirs.getByText("Lobby tiles")).toBeHidden();
  await context.close();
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
    estateId: team.id,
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
    await issue.getByRole("button", { name: "Attach", exact: true }).click();
    await page.getByRole("menuitem", { name: "Add existing" }).click();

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
  await links.getByRole("button", { name: "Remove Painting contract" }).click();
  await expect(links.getByText("Painting contract")).toHaveCount(0);
  await page.reload();
  await expect(links.getByText("Lobby painting")).toBeVisible();
  await expect(links.getByText("Painting contract")).toHaveCount(0);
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
    estateId: team.id,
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
      estateId: team.id,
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
