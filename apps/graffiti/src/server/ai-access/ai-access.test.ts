import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import {
  aiReads,
  estateMembers,
  oauthClients,
  oauthConsents,
  users,
} from "../../../db/schema/index";
import { seedTeam, seedTeamMember } from "../../../db/seed/teams";
import { createTestDb } from "../../../db/testing/test-db";
import { callAuth } from "../auth/call-auth";
import { callFateAs, refusalCodeOf } from "../fate/call-fate-as";
import { deleteUnclaimedApps, endLapsedConnections } from "./clean-up";
import {
  answerAllowScreen,
  askForAiAccess,
  askGraffiti,
  connectAiApp,
  refreshAiApp,
  signInForAi,
} from "./connect-ai-app";
import type { TestAiApp } from "./connect-ai-app";
import { isConnectionOver } from "./connections";
import { logAiRead } from "./reads";
import { setAiAccess } from "./set-ai-access";

const DAY_MS = 24 * 60 * 60 * 1000;

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const seedEstate = async ({ isOn = true } = {}) => {
  const { owner, team } = await seedTeam();
  const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

  if (isOn) {
    await setAiAccess(owner.id, true);
  }

  return { owner, council, estateId: team.id };
};

const statusFor = async ({ accessToken }: TestAiApp) =>
  (await askGraffiti({ authorization: `Bearer ${accessToken}` }, "tools/list")).status;

const setAge = async ({ clientId }: TestAiApp, days: number) => {
  await db
    .update(oauthConsents)
    .set({ updatedAt: new Date(Date.now() - days * DAY_MS) })
    .where(eq(oauthConsents.clientId, clientId));
};

const switchAs = async (userId: number, isOn: boolean) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "estateAiAccess.set",
    input: { isOn },
    select: ["id", "isOn"],
  });

const disconnectAs = async (userId: number, { clientId }: TestAiApp) => {
  const [consent] = await db
    .select({ id: oauthConsents.id })
    .from(oauthConsents)
    .where(eq(oauthConsents.clientId, clientId));

  return await callFateAs(userId, {
    kind: "mutation",
    name: "aiConnection.end",
    input: { id: consent.id },
    select: ["id"],
  });
};

const readOwn = async (userId: number) =>
  await callFateAs(userId, {
    kind: "query",
    name: "aiAccess",
    select: ["id", "connections.appName"],
  });

const readAll = async (userId: number) =>
  await callFateAs(userId, {
    kind: "query",
    name: "estateAiAccess",
    select: ["id", "connections.appName"],
  });

describe("answerMcp", () => {
  it("answers an app that someone allowed, and keeps answering after its key is renewed", async () => {
    const { council } = await seedEstate();
    const app = await connectAiApp(council.email);

    expect(await statusFor(app)).toBe(200);
    expect((await refreshAiApp(app)).status).toBe(200);
  });

  it("refuses a request without a key, a made-up key, and a session cookie", async () => {
    const { council } = await seedEstate();
    const cookie = await signInForAi(council.email);

    const attempts: Array<Record<string, string>> = [
      {},
      { authorization: "Bearer made.up.key" },
      { cookie },
    ];

    for (const headers of attempts) {
      const answer = await askGraffiti(headers, "tools/list");

      expect(answer.status).toBe(401);
      expect(answer.headers.get("www-authenticate")).toContain("oauth-protected-resource/api/mcp");
    }
  });

  it("stops at once when an admin turns AI access off, for good", async () => {
    const { owner, council } = await seedEstate();
    const app = await connectAiApp(council.email);

    await switchAs(owner.id, false);
    expect(await statusFor(app)).toBe(401);
    expect((await refreshAiApp(app)).status).toBe(400);

    await switchAs(owner.id, true);
    expect(await statusFor(app)).toBe(401);
  });

  it("stops at once for someone whose account is off or whose membership ended", async () => {
    const { council } = await seedEstate();
    const app = await connectAiApp(council.email);

    await db.update(users).set({ banned: true }).where(eq(users.id, council.id));
    expect(await statusFor(app)).toBe(401);

    await db.update(users).set({ banned: false }).where(eq(users.id, council.id));
    expect(await statusFor(app)).toBe(200);

    await db
      .update(estateMembers)
      .set({ endedAt: new Date() })
      .where(eq(estateMembers.userId, council.id));
    expect(await statusFor(app)).toBe(401);
  });

  it("stops 90 days after it was allowed, and asks before it starts again", async () => {
    const { council, estateId } = await seedEstate();
    const app = await connectAiApp(council.email);

    await setAge(app, 91);
    await logAiRead({
      connection: { userId: council.id, clientId: app.clientId, appName: "Test app" },
      estateId,
      tool: "search",
    });
    expect(await statusFor(app)).toBe(401);

    const { next } = await askForAiAccess(await signInForAi(council.email), app.clientId);
    expect(next).toMatch(/^\/connect\?/);
  });
});

describe("isConnectionOver", () => {
  const now = new Date("2027-06-01T00:00:00Z");
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);

  it("ends one that nobody used for 30 days", () => {
    expect(isConnectionOver({ approvedAt: daysAgo(60), lastUsedAt: daysAgo(31) }, now)).toBe(true);
    expect(isConnectionOver({ approvedAt: daysAgo(60), lastUsedAt: daysAgo(29) }, now)).toBe(false);
    expect(isConnectionOver({ approvedAt: daysAgo(31), lastUsedAt: null }, now)).toBe(true);
  });

  it("ends one allowed 90 days ago, however much it is used", () => {
    expect(isConnectionOver({ approvedAt: daysAgo(90), lastUsedAt: now }, now)).toBe(true);
  });
});

describe("allowing an app", () => {
  it("asks each time until the person allows it", async () => {
    const { council } = await seedEstate();
    const cookie = await signInForAi(council.email);
    const { next, clientId } = await askForAiAccess(cookie);

    expect(next).toMatch(/^\/connect\?/);

    const refusal: unknown = await (await answerAllowScreen(cookie, next, false)).json();
    expect(refusal).toMatchObject({ url: expect.stringContaining("error=access_denied") });
    expect((await askForAiAccess(cookie, clientId)).next).toMatch(/^\/connect\?/);
  });

  it("is refused while AI access is off, and for a changed request", async () => {
    const { owner, council } = await seedEstate({ isOn: false });
    const cookie = await signInForAi(council.email);
    const { next } = await askForAiAccess(cookie);

    expect((await answerAllowScreen(cookie, next)).status).toBe(403);

    await setAiAccess(owner.id, true);
    const changed = next.replace("ai.example", "evil.example");
    expect((await answerAllowScreen(cookie, changed)).status).toBe(400);
  });

  it("leaves Better Auth's own ways to manage apps closed", async () => {
    const { council } = await seedEstate();
    const cookie = await signInForAi(council.email);

    for (const path of ["/token", "/oauth2/get-clients", "/oauth2/get-consents"]) {
      expect((await callAuth(path, { cookie })).status, path).toBe(404);
    }

    for (const path of ["/oauth2/create-client", "/oauth2/update-consent", "/oauth2/continue"]) {
      expect((await callAuth(path, { cookie, body: {} })).status, path).toBe(404);
    }
  });
});

describe("the estate's switch", () => {
  it("is only for admins", async () => {
    const { council } = await seedEstate({ isOn: false });

    expect(refusalCodeOf(await switchAs(council.id, true))).toBe("UNAUTHORIZED");
  });
});

describe("disconnecting", () => {
  it("is open to the person and to an admin, and to nobody else", async () => {
    const { owner, council, estateId } = await seedEstate();
    const colleague = await seedTeamMember({ estateId, role: EstateMemberRole.AGENT });
    const { owner: stranger } = await seedEstate();
    const app = await connectAiApp(council.email);

    expect(refusalCodeOf(await disconnectAs(colleague.id, app))).toBe("NOT_FOUND");
    expect(refusalCodeOf(await disconnectAs(stranger.id, app))).toBe("NOT_FOUND");
    expect(await statusFor(app)).toBe(200);

    expect(refusalCodeOf(await disconnectAs(owner.id, app))).toBe(null);
    expect(await statusFor(app)).toBe(401);

    const another = await connectAiApp(council.email);
    expect(refusalCodeOf(await disconnectAs(council.id, another))).toBe(null);
    expect(await statusFor(another)).toBe(401);
  });
});

describe("the lists of apps", () => {
  it("show a person their own, and an admin everyone's in the estate", async () => {
    const { owner, council } = await seedEstate();
    const { owner: stranger } = await seedEstate();
    await connectAiApp(council.email);

    const one = { ok: true, data: { connections: { items: [{ node: { appName: "Test app" } }] } } };
    const none = { ok: true, data: { connections: { items: [] } } };

    expect(await readOwn(council.id)).toMatchObject(one);
    expect(await readOwn(owner.id)).toMatchObject(none);
    expect(await readAll(owner.id)).toMatchObject(one);
    expect(await readAll(stranger.id)).toMatchObject(none);
    expect(refusalCodeOf(await readAll(council.id))).toBe("UNAUTHORIZED");
  });
});

describe("the daily clean-up", () => {
  it("ends the apps of people who left, and forgets apps that nobody allowed", async () => {
    const { council } = await seedEstate();
    const app = await connectAiApp(council.email);
    const { clientId: unclaimed } = await askForAiAccess(await signInForAi(council.email));
    const later = new Date(Date.now() + 2 * DAY_MS);

    await deleteUnclaimedApps(later);
    const left = await db.select({ clientId: oauthClients.clientId }).from(oauthClients);
    expect(left).toContainEqual({ clientId: app.clientId });
    expect(left).not.toContainEqual({ clientId: unclaimed });

    await db
      .update(estateMembers)
      .set({ endedAt: new Date() })
      .where(eq(estateMembers.userId, council.id));
    await endLapsedConnections(new Date());
    await db
      .update(estateMembers)
      .set({ endedAt: null })
      .where(eq(estateMembers.userId, council.id));

    expect(await statusFor(app)).toBe(401);
    expect(await db.select().from(aiReads).where(eq(aiReads.clientId, app.clientId))).toEqual([]);
  });
});
