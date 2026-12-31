import { eq } from "drizzle-orm";
import { customAlphabet } from "nanoid";

import { db } from "../client";
import { estates, users } from "../schema/index";
import { insertSeedTeam } from "./insert-team";
import { insertSeedUser } from "./insert-user";
import { assertFound } from "./utils";

type SeedUserOptions = {
  name?: string;
  email?: string;
  password?: string;
  verified?: boolean;
};

const nanoid = customAlphabet("1234567890abcdef", 10);

export const seedTestEmail = () => `${nanoid()}@test.graffiti.test`;

export const seedUser = async ({
  name = nanoid(),
  email,
  password = "password",
  verified = true,
}: SeedUserOptions = {}) => {
  if (!email) {
    email = `${nanoid()}@test.graffiti.test`;
  }

  const user = await insertSeedUser({
    name,
    email,
    password,
    isEmailVerified: verified,
  });

  const insertedTeam = await insertSeedTeam({
    ownerUserId: user.id,
  });

  const team = assertFound(
    await db.query.estates.findFirst({
      where: eq(estates.id, insertedTeam.id),
      with: {
        estateGlobalSettings: true,
      },
    }),
    "team",
  );

  return {
    user,
    team,
  };
};

export const unseedUser = async (userId: number) => {
  await db.delete(estates).where(eq(estates.ownerUserId, userId));
  await db.delete(users).where(eq(users.id, userId));
};

export const unseedUserByEmail = async (email: string) => {
  await db.delete(users).where(eq(users.email, email));
};
