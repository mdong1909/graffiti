import { seedUser } from "@graffiti/db/seed/users";
import { expect, test } from "../../fixtures/test";

import { apiSignin, WEBAPP_ORIGIN_HEADERS } from "../../fixtures/authentication";

test.describe.configure({ mode: "parallel" });

const GUARDED_PATHS = [
  "/api/files/envelope/envelope_unknown/envelopeItem/envelope_item_unknown/replace-pdf",
  "/fate",
  "/api/account/avatar",
  "/api/files/upload",
  "/api/ai/detect-fields",
];

test("[SAME_SITE]: a cookie-authenticated mutation from another origin is refused", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: null });

  for (const path of GUARDED_PATHS) {
    const response = await page.context().request.post(path, {
      headers: { Origin: "https://evil.example.net" },
    });

    expect(response.status()).toBe(403);
  }
});

test("[SAME_SITE]: a mutation with no Origin header is refused", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: null });

  const response = await page.context().request.post(GUARDED_PATHS[0]);

  expect(response.status()).toBe(403);
});

test("[SAME_SITE]: the app origin passes the check", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: null });

  const response = await page.context().request.post(GUARDED_PATHS[0], {
    headers: WEBAPP_ORIGIN_HEADERS,
  });

  expect(response.status()).not.toBe(403);
});

test("[SAME_SITE]: the check does not apply to /api/auth", async ({ page }) => {
  const response = await page.context().request.post("/api/auth/sign-in/email", {
    headers: { Origin: "https://evil.example.net" },
    data: { email: "nobody@example.com", password: "wrong-password" },
  });

  // Better Auth answers for itself (its own origin check, then the credentials), not this middleware.
  expect(response.status()).not.toBe(404);
});
