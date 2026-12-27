import { verifyPasswordHash } from "@graffiti/server/auth/password-hash.ts";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { hasEstate } from "../../../db/estate";
import { createTestDb } from "../../../db/testing/test-db";
import { setUpWithKey } from "./set-up-with-key";

const KEY = "a-long-enough-setup-key";

const INPUT = {
  setupKey: KEY,
  expectedKey: KEY,
  estateName: "Harbour View",
  name: "Ada Tan",
  email: "ada@example.com",
  password: "Password123#",
};

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeEach(async () => {
  testDb = await createTestDb();
});

afterEach(async () => {
  await testDb.dispose();
});

describe("setUpWithKey", () => {
  it("creates the estate with an admin who owns it and can sign in with the password", async () => {
    expect(await hasEstate()).toBe(false);

    const owner = await setUpWithKey(INPUT);

    expect(await hasEstate()).toBe(true);
    expect(await db.query.estates.findMany()).toMatchObject([
      { name: "Harbour View", ownerUserId: owner.id },
    ]);
    expect(await db.query.estateMembers.findMany()).toMatchObject([
      { userId: owner.id, role: EstateMemberRole.AGENT, isAdmin: true },
    ]);
    expect(owner).toMatchObject({ email: "ada@example.com", emailVerified: true });

    const [account] = await db.query.accounts.findMany();

    expect(account).toMatchObject({ userId: owner.id, providerId: "credential" });
    expect(verifyPasswordHash({ password: "Password123#", hash: account.password ?? "" })).toBe(
      true,
    );
  });

  it("refuses a wrong key, and every key when none or a short one is set", async () => {
    for (const keys of [
      { setupKey: "another-long-enough-key", expectedKey: KEY },
      { setupKey: "", expectedKey: undefined },
      { setupKey: "", expectedKey: "" },
      { setupKey: "short", expectedKey: "short" },
    ]) {
      await expect(setUpWithKey({ ...INPUT, ...keys })).rejects.toMatchObject({
        code: AppErrorCode.UNAUTHORIZED,
      });
    }

    expect(await db.query.users.findMany()).toEqual([]);
    expect(await hasEstate()).toBe(false);
  });

  it("adds no second admin once there is an estate, even with the right key", async () => {
    await setUpWithKey(INPUT);

    await expect(
      setUpWithKey({ ...INPUT, email: "eve@example.com", estateName: "Taken Over" }),
    ).rejects.toMatchObject({
      code: AppErrorCode.ALREADY_EXISTS,
    });

    expect(await db.query.users.findMany()).toMatchObject([{ email: "ada@example.com" }]);
    expect(await db.query.estates.findMany()).toMatchObject([{ name: "Harbour View" }]);
  });
});
