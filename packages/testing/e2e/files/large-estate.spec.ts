import { db } from "@db/client";
import { files, fileVersions } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import { FileVersionKind } from "@graffiti/shared/records/enums.ts";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

// More than fate can send with a page.
const FILE_COUNT = 3500;

test("[FILES]: an estate with thousands of files opens the page, and searches it", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  const added = await db
    .insert(files)
    .values(
      Array.from({ length: FILE_COUNT }, (_, index) => ({
        estateId: team.id,
        uploadedById: user.id,
        contentType: "application/pdf",
        name: `Minutes ${index + 1}`,
      })),
    )
    .returning();

  await db.insert(fileVersions).values(
    added.map(({ id }) => ({
      fileId: id,
      kind: FileVersionKind.UPLOADED,
      storageKey: `seed/${id}.pdf`,
    })),
  );

  await apiSignin({ page, email: user.email, redirectPath: null });

  const problems: Array<string> = [];

  page.on("pageerror", (error) => problems.push(error.message));

  expect((await page.goto("/files"))?.status()).toBe(200);
  await expect(page.getByRole("main").getByRole("article")).toHaveCount(FILE_COUNT);

  await page.goto("/files?q=minutes+3499");
  await expect(page.getByRole("heading", { name: "1 file for “minutes 3499”" })).toBeVisible();
  expect(problems).toEqual([]);
});
