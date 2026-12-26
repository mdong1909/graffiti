import { test } from "@playwright/test";

import { E2E_BASE_URL } from "./dev-server";

test("the server is up until you stop this", async () => {
  console.log(
    `\nE2E server ready at ${E2E_BASE_URL}. Run specs in another shell; stop this with Ctrl+C.`,
  );

  // A promise alone doesn't keep the process alive.
  await new Promise(() => {
    setInterval(() => {}, 60_000);
  });
});
