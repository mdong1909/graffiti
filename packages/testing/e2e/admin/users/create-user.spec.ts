import { db } from "@graffiti/db/node";
import { users } from "@graffiti/db/schema";
import { seedTestEmail, seedUser } from "@graffiti/db/seed/users";
import { eq } from "drizzle-orm";
import { waitForHydration } from "../../fixtures/hydration";
import { expect, test } from "../../fixtures/test";
import type { Page } from "../../fixtures/test";

import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { apiSignin, getUserPasswordHash } from "../../fixtures/authentication";
import { getDevInboxLink } from "../../fixtures/dev-inbox";

test.describe.configure({ mode: "parallel" });

/**
 * Fill in the create-user dialog and submit it.
 * Assumes the dialog trigger is already visible on the page.
 */
const submitCreateUserDialog = async ({
  page,
  email,
  name,
}: {
  page: Page;
  email: string;
  name: string;
}) => {
  await page.getByRole("button", { name: "Create User" }).first().click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await dialog.getByLabel("Email").fill(email);
  await dialog.getByLabel("Name").fill(name);

  await dialog.getByTestId("dialog-create-user-button").click();
};

// ─── Happy path ──────────────────────────────────────────────────────────────

test("[ADMIN][CREATE_USER]: admin can create a new user via the dialog", async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  const newUserEmail = seedTestEmail();
  const newUserName = "New Created User";

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: "/admin/users",
  });

  await expect(page.getByRole("heading", { name: "Manage users" })).toBeVisible();

  await submitCreateUserDialog({ page, email: newUserEmail, name: newUserName });

  // After success the dialog closes and we navigate to /admin/users/:id.
  await expect(page).toHaveURL(/\/admin\/users\/\d+$/, { timeout: 10_000 });

  // The user-detail page renders the user's name in the heading.
  await expect(page.getByRole("heading", { level: 1, name: newUserName })).toBeVisible();

  // The user exists in the database.
  const created = await db.query.users.findFirst({
    where: eq(users.email, newUserEmail.toLowerCase()),
  });

  expect(created).toBeDefined();
  expect(created?.name).toBe(newUserName);
});

// ─── emailVerified is set + password is null for admin-created users ────────

test("[ADMIN][CREATE_USER]: a newly created user has emailVerified set and no password", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  const newUserEmail = seedTestEmail();

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: "/admin/users",
  });

  await submitCreateUserDialog({
    page,
    email: newUserEmail,
    name: "Pending Password User",
  });

  // Wait for redirect to confirm the request finished.
  await expect(page).toHaveURL(/\/admin\/users\/\d+$/, { timeout: 10_000 });

  // Admin-created users start with:
  //  - emailVerified set (the admin vouches for the email)
  //  - no password (they set one through the welcome email's link)
  const created = await db.query.users.findFirst({
    where: eq(users.email, newUserEmail.toLowerCase()),
    columns: {
      id: true,
      emailVerified: true,
    },
  });

  if (!created) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: "user not found" });
  }

  expect(created.emailVerified, "admin-created user should have a verified email").toBe(true);
  expect(
    await getUserPasswordHash(created.id),
    "admin-created user must have no password until they use the welcome link",
  ).toBeNull();
});

// ─── Welcome email side effect: a password setup link that works ─────────────

test("[ADMIN][CREATE_USER]: the welcome email lets the new user set a password and sign in", async ({
  page,
  browser,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const newUserEmail = seedTestEmail();
  const newPassword = "Welcome123!";

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: "/admin/users",
  });

  await submitCreateUserDialog({
    page,
    email: newUserEmail,
    name: "Token Recipient",
  });

  await expect(page).toHaveURL(/\/admin\/users\/\d+$/, { timeout: 10_000 });

  const welcomeLink = await getDevInboxLink({
    to: newUserEmail.toLowerCase(),
    subject: "Welcome to Graffiti",
    pathIncludes: "/reset-password/",
    timeoutMs: 30_000,
  });

  // The new user opens the link in their own browser, not the admin's session.
  const newUserContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const newUserPage = await newUserContext.newPage();

  await newUserPage.goto(welcomeLink);
  await waitForHydration(newUserPage, "form");
  await newUserPage.getByLabel("Password", { exact: true }).fill(newPassword);
  await newUserPage.getByLabel("Repeat Password").fill(newPassword);
  await newUserPage.getByRole("button", { name: "Reset Password" }).click();
  await expect(newUserPage.locator("body")).toContainText(
    "Your password has been updated successfully.",
  );

  await apiSignin({
    page: newUserPage,
    email: newUserEmail,
    password: newPassword,
    redirectPath: "/settings/profile",
  });

  await expect(newUserPage).toHaveURL(/\/settings\/profile$/);

  await newUserContext.close();
});

// ─── Duplicate email is rejected ─────────────────────────────────────────────

test("[ADMIN][CREATE_USER]: creating a user with an email that already exists is rejected", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  // Seed an existing user whose email we'll collide with.
  const { user: existingUser } = await seedUser({ isPersonalTeam: true });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: "/admin/users",
  });

  await submitCreateUserDialog({
    page,
    email: existingUser.email,
    name: "Collision Attempt",
  });

  // The dialog should stay open with the error in its footer. Either way
  // we must NOT navigate to a new user detail page.
  await page.waitForTimeout(1000);
  await expect(page).not.toHaveURL(/\/admin\/users\/\d+$/);

  // The existing user record must not have been mutated by the attempt.
  const stillExisting = await db.query.users.findFirst({
    where: eq(users.email, existingUser.email),
    columns: {
      id: true,
      name: true,
      emailVerified: true,
    },
  });

  expect(stillExisting?.id).toBe(existingUser.id);
  expect(stillExisting?.name).toBe(existingUser.name);
  // The seeded user was verified — make sure the failed create didn't
  // somehow flip the flag.
  expect(stillExisting?.emailVerified).not.toBeNull();

  // Count of users with this email must still be 1.
  const matching = await db.$count(users, eq(users.email, existingUser.email));
  expect(matching).toBe(1);
});

// ─── Validation: empty form ──────────────────────────────────────────────────

test("[ADMIN][CREATE_USER]: submitting an empty form shows validation errors and does not create a user", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: "/admin/users",
  });

  await page.getByRole("button", { name: "Create User" }).first().click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  // Submit without filling anything.
  await dialog.getByTestId("dialog-create-user-button").click();

  // Validation errors are surfaced for both required fields. Their presence
  // proves react-hook-form's zodResolver blocked the submit before the
  // mutation ran, so no DB write could have happened.
  await expect(dialog.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  await expect(dialog.getByLabel("Name")).toHaveAttribute("aria-invalid", "true");

  // Dialog stays open and we must not have navigated to a user detail page.
  await expect(dialog).toBeVisible();
  await expect(page).not.toHaveURL(/\/admin\/users\/\d+$/);
});

// ─── Validation: malformed email ─────────────────────────────────────────────

test("[ADMIN][CREATE_USER]: a malformed email is rejected client-side", async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: "/admin/users",
  });

  await page.getByRole("button", { name: "Create User" }).first().click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  const emailInput = dialog.getByLabel("Email");

  await emailInput.fill("not-an-email");
  await dialog.getByLabel("Name").fill("Some Name");

  // The Email input is rendered with type="email" and the form does not set
  // noValidate, so the browser's native HTML5 constraint validation rejects
  // the malformed value and blocks the submit event from ever firing. (As a
  // result react-hook-form's zodResolver never runs and `aria-invalid` is
  // not flipped to true — the browser is the layer doing the rejection.) We
  // assert directly on the input's ValidityState to prove the value is
  // recognised as invalid client-side.
  await expect(emailInput).toHaveJSProperty("validity.valid", false);

  await dialog.getByTestId("dialog-create-user-button").click();

  // Dialog stays open and we must not have navigated.
  await expect(dialog).toBeVisible();
  await expect(page).not.toHaveURL(/\/admin\/users\/\d+$/);

  // The bogus email is definitely not present in the DB — a targeted check
  // on a specific row, not a global count, so it's safe to run in parallel.
  const bogus = await db.query.users.findFirst({
    where: eq(users.email, "not-an-email"),
  });
  expect(bogus).toBeUndefined();
});

// ─── Cancel button closes dialog without creating ───────────────────────────

test("[ADMIN][CREATE_USER]: clicking Cancel closes the dialog and does not create a user", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: "/admin/users",
  });

  const newUserEmail = seedTestEmail();

  await page.getByRole("button", { name: "Create User" }).first().click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  // Fill in valid data but cancel anyway.
  await dialog.getByLabel("Email").fill(newUserEmail);
  await dialog.getByLabel("Name").fill("Cancelled User");

  await dialog.getByRole("button", { name: "Cancel" }).click();

  await expect(dialog).not.toBeVisible();

  // No user was created with that email.
  const created = await db.query.users.findFirst({
    where: eq(users.email, newUserEmail.toLowerCase()),
  });
  expect(created).toBeUndefined();
});

// ─── Email is lowercased when stored ─────────────────────────────────────────

test("[ADMIN][CREATE_USER]: email entered with mixed case is normalised to lowercase", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  // Build a known mixed-case email.
  const rawEmail = seedTestEmail();
  const mixedCaseEmail = rawEmail.replace(/^./, (c) => c.toUpperCase());

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: "/admin/users",
  });

  await submitCreateUserDialog({
    page,
    email: mixedCaseEmail,
    name: "Mixed Case Email User",
  });

  await expect(page).toHaveURL(/\/admin\/users\/\d+$/, { timeout: 10_000 });

  // Look up by lowercased form — that's the canonical storage.
  const created = await db.query.users.findFirst({
    where: eq(users.email, rawEmail.toLowerCase()),
    columns: {
      id: true,
      email: true,
      emailVerified: true,
    },
  });

  expect(created).toBeDefined();
  expect(created?.email).toBe(rawEmail.toLowerCase());
  // Verified — admin vouches for the email. Case normalisation must not
  // affect verification state.
  expect(created?.emailVerified).not.toBeNull();
});

// ─── Access control: non-admin cannot see the Create User affordance ────────

test("[ADMIN][CREATE_USER]: non-admin user redirected away from /admin/users and cannot see Create User button", async ({
  page,
}) => {
  const { user: nonAdminUser } = await seedUser({ isAdmin: false });

  await apiSignin({
    page,
    email: nonAdminUser.email,
    redirectPath: "/admin/users",
  });

  // Non-admins are redirected away from /admin/*; the admin heading must not
  // be visible.
  await expect(page.getByRole("heading", { name: "Manage users" })).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Create User" })).not.toBeVisible();
});

test("[ADMIN][CREATE_USER]: unauthenticated user cannot access /admin/users", async ({ page }) => {
  // No apiSignin — just navigate directly.
  await page.goto("/admin/users");

  await expect(page).not.toHaveURL(/\/admin\/users$/);
  await expect(page.getByRole("button", { name: "Create User" })).not.toBeVisible();
});
