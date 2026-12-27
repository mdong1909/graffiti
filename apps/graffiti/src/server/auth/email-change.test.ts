import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, it, expect } from "vite-plus/test";

import { db } from "../../../db/client";
import { users, verifications, sessions, recipients } from "../../../db/schema/index";
import { seedPendingDocument } from "../../../db/seed/documents";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser, seedTestEmail } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { callFateAs } from "../fate/call-fate-as";
import { runJobsInProcess } from "../jobs/run-jobs-in-process";
import { callAuth } from "./call-auth";
import { readEmailChange } from "./email-change";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  testDb = await createTestDb();
});
afterAll(async () => {
  await testDb.dispose();
});

const request = (actor: number, id: number, email: string) =>
  callFateAs(actor, {
    kind: "mutation",
    name: "adminUser.requestEmailChange",
    input: { id, email },
    select: ["email"],
  });
const confirm = (actor: number, input: unknown) =>
  callFateAs(actor, {
    kind: "mutation",
    name: "viewer.confirmEmailChange",
    input,
    select: ["email"],
  });
const setup = async () => {
  const { emailsTo } = runJobsInProcess();
  const { user: admin, team } = await seedUser();
  const member = await seedTeamMember({ estateId: team.id });
  const email = seedTestEmail().toLowerCase();
  const send = async () => {
    expect(await request(admin.id, member.id, email.toUpperCase())).toMatchObject({
      ok: true,
      data: { email: member.email },
    });
    const token =
      emailsTo(email)
        .at(-1)
        ?.text.match(/emailChange=([a-zA-Z0-9_-]{32})/)?.[1] ?? "";
    expect(token).toHaveLength(32);
    return { email, token };
  };
  return { admin, member, team, email, send, emailsTo };
};

describe("adminUser.requestEmailChange", () => {
  it("sends only to the new inbox and keeps the current address until confirmation", async () => {
    const { admin, member, email, send, emailsTo } = await setup();
    const proof = await send();
    expect(emailsTo(email)).toMatchObject([{ subject: "Verify your new Graffiti email" }]);
    expect(emailsTo(member.email)).toEqual([]);
    expect(emailsTo(admin.email)).toEqual([]);
    await readEmailChange(member.id, proof.token);
    expect(
      await db.query.users.findFirst({
        where: eq(users.id, member.id),
      }),
    ).toMatchObject({ email: member.email });
    expect(await confirm(member.id, proof)).toMatchObject({ ok: true, data: { email } });
    expect(emailsTo(member.email)).toEqual([]);
  });

  it("refuses another estate, malformed input and addresses in use without sending mail", async () => {
    const { admin, member, emailsTo } = await setup();
    const { user: other } = await seedUser();
    expect(await request(other.id, member.id, "other@example.com")).toMatchObject({ ok: false });
    for (const email of [admin.email.toUpperCase(), member.email, "bad", "bad@localhost"]) {
      expect(await request(admin.id, member.id, email)).toMatchObject({ ok: false });
    }
    expect(emailsTo(member.email)).toEqual([]);
  });
});

describe("readEmailChange", () => {
  it("shows the proposed address only to the right member without spending the link", async () => {
    const { admin, member, email, send } = await setup();
    const proof = await send();
    expect(await readEmailChange(admin.id, proof.token)).toBeNull();
    expect(await readEmailChange(member.id, "invalid")).toBeNull();
    expect(await readEmailChange(member.id, proof.token)).toEqual({ email, token: proof.token });
    expect(await confirm(member.id, { ...proof, token: "x".repeat(32) })).toMatchObject({
      ok: false,
    });
    expect(await confirm(member.id, proof)).toMatchObject({ ok: true });
    expect(await readEmailChange(member.id, proof.token)).toBeNull();
  });
});

describe("viewer.confirmEmailChange", () => {
  it("binds the link to the signed-in member and the proposed address, and spends them once", async () => {
    const { admin, member, send, email } = await setup();
    const proof = await send();
    expect(await confirm(admin.id, { ...proof, userId: member.id })).toMatchObject({ ok: false });
    expect(await confirm(member.id, { ...proof, email: "other@example.com" })).toMatchObject({
      ok: false,
    });
    expect(
      await db.query.users.findFirst({
        where: eq(users.id, member.id),
      }),
    ).toMatchObject({ email: member.email });
    expect(await confirm(member.id, proof)).toMatchObject({ ok: true, data: { email } });
    expect(await confirm(member.id, proof)).toMatchObject({ ok: false });
    expect(
      await db.query.users.findFirst({
        where: eq(users.id, member.id),
      }),
    ).toMatchObject({ email, emailVerified: true });
  });
  it("keeps pending requests at either address with the member", async () => {
    const { admin, member, team, email, send } = await setup();
    const pending = await seedPendingDocument(admin, team.id, [member.email, email]);
    expect(await confirm(member.id, await send())).toMatchObject({ ok: true });
    expect(
      await db.query.recipients.findMany({
        where: eq(recipients.envelopeId, pending.id),
        columns: {
          userId: true,
        },
      }),
    ).toEqual([{ userId: member.id }, { userId: member.id }]);
  });

  it("rejects replaced and expired links", async () => {
    const { member, send } = await setup();
    const first = await send();
    const second = await send();
    expect(await readEmailChange(member.id, first.token)).toBeNull();
    expect(await confirm(member.id, first)).toMatchObject({ ok: false });
    await db
      .update(verifications)
      .set({
        expiresAt: new Date(0),
      })
      .where(eq(verifications.identifier, `email-change:${member.id}`));
    expect(await readEmailChange(member.id, second.token)).toBeNull();
    expect(await confirm(member.id, second)).toMatchObject({ ok: false });
  });
  it("rechecks availability before committing a change", async () => {
    const { member, send, email } = await setup();
    const proof = await send();
    await seedUser({ email });
    expect(await confirm(member.id, proof)).toMatchObject({ ok: false });
    expect(
      await db.query.users.findFirst({
        where: eq(users.id, member.id),
      }),
    ).toMatchObject({ email: member.email });
  });
  it("retires links addressed to the previous inbox and other sessions", async () => {
    const { member, send } = await setup();
    await callAuth("/request-password-reset", {
      body: { email: member.email, redirectTo: "/reset-password" },
    });
    const links = () =>
      db.query.verifications.findMany({
        where: eq(verifications.value, String(member.id)),
      });
    expect(await links()).toHaveLength(1);
    await db.insert(sessions).values({
      id: 500,
      userId: member.id,
      token: "other-device",
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    });
    expect(await confirm(member.id, await send())).toMatchObject({ ok: true });
    expect(await links()).toHaveLength(0);
    expect(
      await db.query.sessions.findFirst({
        where: eq(sessions.id, 500),
      }),
    ).toBeUndefined();
  });
});
