import { setWhisper } from "@graffiti/server/ai/whisper.ts";
import type { AskWhisper } from "@graffiti/server/ai/whisper.ts";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { rateLimits } from "../../../db/schema/index";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { POST } from "../../../routes/api/issues/transcribe";
import { callRouteAs } from "../../server/call-route-as";
import { runJobsInProcess } from "../../server/jobs/run-jobs-in-process";
import { endMemberships } from "../../server/team/end-memberships";
import { createIssue, updateIssue } from "./change-issue.server";
import { transcribe } from "./transcribe.server";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess();
});

beforeEach(() => {
  setWhisper({
    isOn: () => true,
    run: async () => await Promise.resolve('{"text":"The gate sticks."}'),
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const seedCouncil = async () => {
  const { team } = await seedUser();

  return await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });
};

const hear =
  (text: string): AskWhisper =>
  async () =>
    await Promise.resolve(text);

const send = async (
  userId: number | null,
  bytes: Uint8Array<ArrayBuffer>,
  origin = "http://localhost",
) => {
  const body = new FormData();

  body.append("file", new File([bytes], "recording.webm"));

  return await callRouteAs(
    userId,
    { pattern: "/api/issues/transcribe", route: POST },
    "/api/issues/transcribe",
    { method: "POST", headers: { origin }, body },
  );
};

describe("writing down a recording", () => {
  it("answers with the words, told only the open issues of the speaker's own estate", async () => {
    const council = await seedCouncil();
    const other = await seedCouncil();
    const asked: Array<ReadonlyArray<string>> = [];

    await createIssue(council.id, { title: "Fix the gate" });
    await updateIssue(council.id, {
      id: await createIssue(council.id, { title: "Finished" }),
      status: "DONE",
    });
    await createIssue(other.id, { title: "Theirs" });

    expect(
      await transcribe({
        userId: council.id,
        audio: WEBM,
        ask: async ({ names }) => {
          asked.push(names);

          return await Promise.resolve("The gate sticks.");
        },
      }),
    ).toBe("The gate sticks.");
    expect(asked).toEqual([["Fix the gate"]]);
  });

  it("says so when it heard no words, or the AI fails", async () => {
    const { id: userId } = await seedCouncil();

    await expect(transcribe({ userId, audio: WEBM, ask: hear("") })).rejects.toMatchObject({
      userMessage: "It heard no words. Record it again, closer to the microphone.",
    });
    await expect(
      transcribe({
        userId,
        audio: WEBM,
        ask: async () => await Promise.reject(new Error("No answer")),
      }),
    ).rejects.toMatchObject({ userMessage: "The AI couldn’t write it down. Try again." });
  });

  it("stops at 60 recordings a day", async () => {
    const { id: userId } = await seedCouncil();
    const say = async () => await transcribe({ userId, audio: WEBM, ask: hear("Hi") });

    await say();
    await db
      .update(rateLimits)
      .set({ count: 60 })
      .where(eq(rateLimits.action, "issues.transcribe"));
    await expect(say()).rejects.toMatchObject({ code: AppErrorCode.TOO_MANY_REQUESTS });
  });

  it("takes a recording over the route, and refuses anything else sent to it", async () => {
    const council = await seedCouncil();
    const answer = await send(council.id, WEBM);

    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ text: "The gate sticks." });

    const page = await send(council.id, new TextEncoder().encode("<html></html>"));

    expect(page.status).toBe(400);
    expect(await page.json()).toEqual({ error: "That recording can’t be read." });
  });

  it("refuses someone signed out, someone who left the estate, and another site", async () => {
    const council = await seedCouncil();
    const { user: admin, team } = await seedUser();
    const former = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

    await endMemberships({
      userIds: [former.id],
      endedById: admin.id,
      requestMetadata: { requestMetadata: {}, source: "app", auth: "session" },
    });

    expect((await send(null, WEBM)).status).toBe(401);
    expect((await send(former.id, WEBM)).status).toBe(403);
    expect((await send(council.id, WEBM, "https://evil.example.net")).status).toBe(403);
  });
});

/** How a WebM file starts. */
const WEBM = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0]);
