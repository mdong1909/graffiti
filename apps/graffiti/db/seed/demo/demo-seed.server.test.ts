import { DocumentStatus, IssueStatus } from "@graffiti/shared/records/enums.ts";
import { eq, isNotNull, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, expect, it, vi } from "vite-plus/test";

import { db } from "../../client";
import {
  envelopes,
  equipmentItems,
  feedback,
  feedbackFiles,
  feedComments,
  feedReactions,
  fileCategories,
  issueComments,
  issues,
  issueVendors,
  mapPins,
  searchLogs,
  tenderBids,
  tenders,
  vendors,
} from "../../schema/index";
import { createTestDb } from "../../testing/test-db";
import { seedDatabase } from "../initial-seed";
import { seedReferenceData } from "../reference-data";
import { seedDemo } from "./demo-seed";

const stored = new Map<string, Uint8Array<ArrayBuffer>>();

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  vi.stubEnv("ENCRYPTION_KEY", "secret");
  vi.stubEnv("ENCRYPTION_SECONDARY_KEY", "another secret");
  testDb = await createTestDb();

  await seedReferenceData();
  await seedDatabase();
  await seedDemo({
    write: (name, bytes) => {
      const key = `seed/${stored.size}-${name}`;

      stored.set(key, new Uint8Array(bytes));

      return key;
    },
    read: (key) => stored.get(key) ?? null,
  });
}, 60_000);

afterAll(async () => {
  vi.unstubAllEnvs();
  await testDb.dispose();
});

it("has a contract and an issue in every status", async () => {
  const contracts = await db.selectDistinct({ status: envelopes.status }).from(envelopes);
  const work = await db.selectDistinct({ status: issues.status }).from(issues);

  expect(contracts.map(({ status }) => status).toSorted()).toEqual(
    Object.values(DocumentStatus).toSorted(),
  );
  expect(work.map(({ status }) => status).toSorted()).toEqual(
    Object.values(IssueStatus).toSorted(),
  );
});

it("has an issue a vendor's people opened, one shared with them and one that no longer is", async () => {
  const found = await db
    .select({
      title: issues.title,
      isStopped: sql<boolean>`${issueVendors.unsharedAt} is not null`,
    })
    .from(issueVendors)
    .innerJoin(issues, eq(issues.id, issueVendors.issueId))
    .where(isNotNull(issueVendors.sharedAt))
    .orderBy(issues.number);

  expect(found).toEqual([
    { title: "Weekly updates on the repainting", isStopped: false },
    { title: "Weekly updates on the repainting", isStopped: false },
    { title: "Loose tiles by the block A lift", isStopped: false },
    { title: "Pick a colour for the lobby", isStopped: true },
    { title: "Damp patch behind the ramp", isStopped: false },
    { title: "Paint deliveries are being held at the gate", isStopped: false },
  ]);
});

it("has one tender that takes bids and one that closed", async () => {
  const found = await db
    .select({ closesAt: tenders.closesAt })
    .from(tenders)
    .orderBy(tenders.closesAt);

  expect(found.map(({ closesAt }) => closesAt > new Date())).toEqual([false, true]);
});

it("has bids from companies the register knows, and one that was struck off", async () => {
  const bids = await db
    .select({
      uen: tenderBids.uen,
      acraStatus: tenderBids.acraStatus,
    })
    .from(tenderBids)
    .orderBy(tenderBids.uen);

  expect(bids).toEqual([
    { uen: "200988776C", acraStatus: "registered" },
    { uen: "201155667D", acraStatus: "registered" },
    { uen: "201677889G", acraStatus: "deregistered" },
    { uen: "53312345X", acraStatus: "registered" },
  ]);
});

it.each<[string, PgTable]>([
  ["bids", tenderBids],
  ["issue comments", issueComments],
  ["feed comments", feedComments],
  ["reactions", feedReactions],
  ["tags on files", fileCategories],
  ["vendors", vendors],
  ["equipment", equipmentItems],
  ["map pins", mapPins],
  ["feedback", feedback],
  ["feedback files", feedbackFiles],
  ["searches", searchLogs],
])("has %s", async (_, table) => {
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(table);

  expect(row.count).toBeGreaterThan(0);
});
