import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { avatarImages, estates, users } from "../../../db/schema/index";
import { seedTeamMember } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { POST } from "../../../routes/api/account/avatar";
import { callRouteAs } from "../call-route-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const stored: Array<string> = [];

beforeAll(async () => {
  testDb = await createTestDb();

  setStorageProvider({
    uploadFile: async ({ name }) => {
      stored.push(name);

      return { key: name };
    },
    getFile: async () => null,
    deleteFile: async () => {},
  });
});

afterAll(async () => {
  await testDb.dispose();
});

const postAvatar = async (
  userId: number | null,
  init: { headers?: Record<string, string>; body: BodyInit },
) => {
  const response = await callRouteAs(
    userId,
    { pattern: "/api/account/avatar", route: POST },
    "/api/account/avatar",
    {
      ...init,
      method: "POST",
      headers: {
        ...init.headers,
        origin: "http://localhost",
      },
    },
  );

  return { status: response.status, body: await response.text() };
};

const pictureFor = (estateId?: number) => {
  const body = new FormData();

  body.append("file", new File(["picture"], "avatar.png", { type: "image/png" }));

  if (estateId) {
    body.append("estateId", String(estateId));
  }

  return { body };
};

const avatarOf = async (userId: number) =>
  (
    await db.query.users.findFirst({
      where: eq(users.id, userId),
    })
  )?.avatarImageId;

describe("the avatar route", () => {
  it("keeps the avatar when the upload was cut off", async () => {
    const { user } = await seedUser();
    const [avatar] = await db.insert(avatarImages).values({ key: "stored" }).returning();

    await db.update(users).set({ avatarImageId: avatar.id }).where(eq(users.id, user.id));

    const { status, body } = await postAvatar(user.id, {
      headers: {
        "content-type": "multipart/form-data; boundary=cut-off",
      },
      body: '--cut-off\r\nContent-Disposition: form-data; name="file"; filename="avatar.png"\r\n\r\nnot-finished',
    });

    expect(status).toBe(400);
    expect(body).toContain("INVALID_BODY");
    expect(await avatarOf(user.id)).toBe(avatar.id);
  });

  it("refuses a team's avatar to anyone who doesn't manage it", async () => {
    const { team } = await seedUser();
    const member = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });
    const { user: outsider } = await seedUser();

    for (const { id } of [member, outsider]) {
      const { status, body } = await postAvatar(id, pictureFor(team.id));

      expect(status).toBe(404);
      expect(body).toContain("TEAM_NOT_FOUND");
    }

    expect(
      await db.query.estates.findFirst({
        where: eq(estates.id, team.id),
      }),
    ).toMatchObject({ avatarImageId: null });
  });

  it("refuses someone signed out, and someone switched off whose session is still open", async () => {
    const { user } = await seedUser();

    await db.update(users).set({ banned: true }).where(eq(users.id, user.id));

    const disabled = await postAvatar(user.id, pictureFor());

    expect(disabled.status).toBe(403);
    expect(disabled.body).toContain("ACCOUNT_DISABLED");
    expect((await postAvatar(null, pictureFor())).status).toBe(401);
    expect(await avatarOf(user.id)).toBeNull();
    expect(stored).toEqual([]);
  });
});
