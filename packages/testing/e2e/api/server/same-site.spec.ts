import { seedUser } from "@db/seed/users";

import { apiSignin } from "../../fixtures/authentication";
import { expect, test } from "../../fixtures/test";

test.describe.configure({ mode: "parallel" });

const GUARDED_PATHS = [
  "/api/files/envelope/envelope_unknown/envelopeItem/envelope_item_unknown/replace-pdf",
  "/fate",
  "/api/account/avatar",
  "/api/files/upload",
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
