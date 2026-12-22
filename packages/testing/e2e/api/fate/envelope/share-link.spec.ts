import { seedPendingDocument } from "@graffiti/db/seed/documents";
import { seedUser } from "@graffiti/db/seed/users";
import { expect, test } from "../../../fixtures/test";

import { apiSignin } from "../../../fixtures/authentication";
import { callFate } from "../../../fixtures/fate";
import { fateErrorCode } from "../../../fixtures/fate-envelope";

const createShareLink = async (page: Parameters<typeof callFate>[0], envelopeId: string) =>
  await callFate(page, {
    kind: "mutation",
    name: "envelope.createShareLink",
    input: {
      envelopeId,
    },
    select: ["id", "slug", "email"],
  });

test("[FATE][SHARE_LINK]: the owner gets one share link for a document and reads the same one again", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const { user: recipient } = await seedUser();
  const document = await seedPendingDocument(user, team.id, [recipient]);

  await apiSignin({ page, email: user.email, redirectPath: null });

  const first = await createShareLink(page, document.id);
  const second = await createShareLink(page, document.id);

  expect(first.ok).toBe(true);

  const link = (first.ok ? first.data : null) as { id: string; slug: string; email: string };

  expect(link.slug).not.toBe("");
  expect(link.id).toBe(link.slug);
  expect(link.email).toBe(user.email);
  expect(second.ok ? second.data : null).toEqual(link);
});

test("[FATE][SHARE_LINK]: a user outside the document team cannot create its share link", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const { user: recipient } = await seedUser();
  const { user: outsider } = await seedUser();
  const document = await seedPendingDocument(user, team.id, [recipient]);

  await apiSignin({ page, email: outsider.email, redirectPath: null });

  expect(fateErrorCode(await createShareLink(page, document.id))).toBe("NOT_FOUND");
});
