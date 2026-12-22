import { seedPendingDocument } from "@graffiti/db/seed/documents";
import { seedUser } from "@graffiti/db/seed/users";
import { customAlphabet } from "nanoid";
import type { Page } from "../../../fixtures/test";
import { expect, test } from "../../../fixtures/test";

import { apiSignin } from "../../../fixtures/authentication";
import { callFate } from "../../../fixtures/fate";
import { parseJsonText } from "../../../fixtures/json";

const nanoid = customAlphabet("1234567890abcdef", 10);

test.describe.configure({ mode: "parallel" });

type AdminDocumentsPage = {
  count: number;
  documents: {
    items: Array<{
      node: {
        id: string;
      };
    }>;
  };
};

const callAdminFindDocuments = async (page: Page, query: string) => {
  const outcome = await callFate(page, {
    kind: "query",
    name: "adminDocuments",
    args: {
      query,
      page: 1,
      perPage: 20,
    },
    select: ["id", "count", "documents.id", "documents.title"],
  });

  if (!outcome.ok) {
    return {
      outcome,
      result: null,
    };
  }

  const documentsPage = parseJsonText<AdminDocumentsPage>(JSON.stringify(outcome.data));

  return {
    outcome,
    result: {
      count: documentsPage.count,
      data: documentsPage.documents.items.map(({ node }) => node),
    },
  };
};

// ─── Access control ──────────────────────────────────────────────────────────

test("[ADMIN][FATE][FIND_DOCUMENTS]: non-admin user is refused", async ({ page }) => {
  const { user: nonAdminUser } = await seedUser({ isAdmin: false });

  await apiSignin({ page, email: nonAdminUser.email, redirectPath: null });

  const { outcome } = await callAdminFindDocuments(page, "recipient:anything");

  expect(outcome).toMatchObject({
    ok: false,
    error: {
      code: "UNAUTHORIZED",
    },
  });
});

// ─── recipient: prefix ───────────────────────────────────────────────────────

test("[ADMIN][FATE][FIND_DOCUMENTS]: recipient prefix matches by recipient email", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: sender, team } = await seedUser();

  const recipientEmail = `recipient-find-${nanoid()}@test.graffiti.test`;

  const matchingDocument = await seedPendingDocument(sender, team.id, [recipientEmail], {
    createDocumentOptions: { title: `recipient-find-match-${nanoid()}` },
  });

  const otherDocument = await seedPendingDocument(
    sender,
    team.id,
    [`other-${nanoid()}@test.graffiti.test`],
    {
      createDocumentOptions: { title: `recipient-find-other-${nanoid()}` },
    },
  );

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const { outcome, result } = await callAdminFindDocuments(page, `recipient:${recipientEmail}`);

  expect(outcome.ok).toBe(true);
  expect(result?.count).toBe(1);
  expect(result?.data.map((document) => document.id)).toContain(matchingDocument.id);
  expect(result?.data.map((document) => document.id)).not.toContain(otherDocument.id);
});

test("[ADMIN][FATE][FIND_DOCUMENTS]: recipient prefix matches by recipient name case-insensitively", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: sender, team } = await seedUser();

  const recipientName = `recipient-name-${nanoid()}`;
  const { user: recipientUser } = await seedUser({ name: recipientName });

  const matchingDocument = await seedPendingDocument(sender, team.id, [recipientUser], {
    createDocumentOptions: { title: `recipient-name-match-${nanoid()}` },
  });

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  // Query the uppercased name: matching must be case-insensitive.
  const { outcome, result } = await callAdminFindDocuments(
    page,
    `recipient:${recipientName.toUpperCase()}`,
  );

  expect(outcome.ok).toBe(true);
  expect(result?.count).toBe(1);
  expect(result?.data.map((document) => document.id)).toContain(matchingDocument.id);
});

test("[ADMIN][FATE][FIND_DOCUMENTS]: recipient prefix with empty value returns no results", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const emptyValueSearch = await callAdminFindDocuments(page, "recipient:");

  expect(emptyValueSearch.outcome.ok).toBe(true);
  expect(emptyValueSearch.result?.data).toEqual([]);
  expect(emptyValueSearch.result?.count).toBe(0);

  // Whitespace-only values are treated the same as empty.
  const whitespaceValueSearch = await callAdminFindDocuments(page, "recipient:   ");

  expect(whitespaceValueSearch.outcome.ok).toBe(true);
  expect(whitespaceValueSearch.result?.data).toEqual([]);
  expect(whitespaceValueSearch.result?.count).toBe(0);
});

test("[ADMIN][FATE][FIND_DOCUMENTS]: recipient prefix with no matches returns no results", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const { outcome, result } = await callAdminFindDocuments(
    page,
    "recipient:zzzz-no-such-recipient-9x7q",
  );

  expect(outcome.ok).toBe(true);
  expect(result?.data).toEqual([]);
  expect(result?.count).toBe(0);
});

test("[ADMIN][FATE][FIND_DOCUMENTS]: recipient prefix with numeric value matches by exact recipient ID", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: sender, team } = await seedUser();

  const matchingDocument = await seedPendingDocument(
    sender,
    team.id,
    [`recipient-id-${nanoid()}@test.graffiti.test`],
    {
      createDocumentOptions: { title: `recipient-id-match-${nanoid()}` },
    },
  );

  const recipient = matchingDocument.recipients[0];

  // A decoy whose recipient email contains the ID as text: an exact ID lookup
  // must exclude it, while an accidental "ID or contains" match would not.
  const decoyDocument = await seedPendingDocument(
    sender,
    team.id,
    [`decoy-${recipient.id}-${nanoid()}@test.graffiti.test`],
    {
      createDocumentOptions: { title: `recipient-id-decoy-${nanoid()}` },
    },
  );

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const { outcome, result } = await callAdminFindDocuments(page, `recipient:${recipient.id}`);

  expect(outcome.ok).toBe(true);
  expect(result?.count).toBe(1);
  expect(result?.data.map((document) => document.id)).toContain(matchingDocument.id);
  expect(result?.data.map((document) => document.id)).not.toContain(decoyDocument.id);
});

test("[ADMIN][FATE][FIND_DOCUMENTS]: recipient prefix with nonexistent recipient ID returns no results", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  // Int4 max - 1: a valid ID-shaped number that no autoincrement recipient
  // sequence will plausibly reach, and that no other test seeds as text.
  const { outcome, result } = await callAdminFindDocuments(page, "recipient:2147483646");

  expect(outcome.ok).toBe(true);
  expect(result?.data).toEqual([]);
  expect(result?.count).toBe(0);
});

test("[ADMIN][FATE][FIND_DOCUMENTS]: recipient prefix with oversized number falls back to text search", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: sender, team } = await seedUser();

  // 99999999999999 exceeds Int4, so it cannot be an ID lookup: it must be
  // treated as text (and must not 500).
  const oversizedNumber = "99999999999999";

  const matchingDocument = await seedPendingDocument(
    sender,
    team.id,
    [`${oversizedNumber}-${nanoid()}@test.graffiti.test`],
    {
      createDocumentOptions: { title: `recipient-oversized-${nanoid()}` },
    },
  );

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  const { outcome, result } = await callAdminFindDocuments(page, `recipient:${oversizedNumber}`);

  expect(outcome.ok).toBe(true);
  expect(result?.data.map((document) => document.id)).toContain(matchingDocument.id);
});

test("[ADMIN][FATE][FIND_DOCUMENTS]: user and team prefixes with oversized numbers return no results", async ({
  page,
}) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: adminUser.email, redirectPath: null });

  // 99999999999999 exceeds Int4, so it can never be a valid user or team ID.
  // The ID schema must reject it so the query returns empty instead of
  // overflowing Postgres and erroring.
  const userSearch = await callAdminFindDocuments(page, "user:99999999999999");

  expect(userSearch.outcome.ok).toBe(true);
  expect(userSearch.result?.data).toEqual([]);
  expect(userSearch.result?.count).toBe(0);

  const teamSearch = await callAdminFindDocuments(page, "team:99999999999999");

  expect(teamSearch.outcome.ok).toBe(true);
  expect(teamSearch.result?.data).toEqual([]);
  expect(teamSearch.result?.count).toBe(0);
});
