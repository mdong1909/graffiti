import { TeamMemberRole } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { teamMemberInvites, teamMembers, users } from "@graffiti/db/schema";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { generateDatabaseId } from "@graffiti/lib/universal/id";
import { and, eq, inArray } from "drizzle-orm";
import { customAlphabet } from "nanoid";

import { newAdminApi, newAnonymousApi } from "../../fixtures/api-contexts";
import { callFate } from "../../fixtures/fate";
import { expect, test } from "../../fixtures/test";

const nanoid = customAlphabet("1234567890abcdef", 10);

/**
 * Mirrors what SSO left behind before emails were normalised: a mixed-case account sharing
 * its address with a lowercase account.
 */
const seedCaseVariantUsers = async () => {
  const mixedCaseEmail = `Jane.${nanoid()}@Test.Graffiti.com`;

  const [mixedCaseUser] = await db
    .insert(users)
    .values({
      email: mixedCaseEmail,
      name: "Jane",
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning();

  const { user: lowercaseUser } = await seedUser({ email: mixedCaseEmail.toLowerCase() });

  return { lowercaseUser, mixedCaseUser, mixedCaseEmail };
};

type SeedInviteOptions = {
  email: string;
  teamId: number;
};

const seedInvite = async ({ email, teamId }: SeedInviteOptions) => {
  const [invite] = await db
    .insert(teamMemberInvites)
    .values({
      id: generateDatabaseId("member_invite"),
      email,
      teamId,
      role: TeamMemberRole.MEMBER,
      token: nanoid(),
    })
    .returning();

  return invite;
};

const acceptInvite = async (token: string) => {
  const api = await newAnonymousApi();

  const response = await api.post(`/api/invite/${token}/accept`);

  expect(response.ok()).toBe(true);

  await api.dispose();
};

const findMemberUserIds = async (teamId: number) => {
  const members = await db.query.teamMembers.findMany({
    where: eq(teamMembers.teamId, teamId),
  });

  return members.map((member) => member.userId);
};

// An invite is accepted by the account its address resolves to, so the member that appears shows which one it was.
test("[USER][EMAIL_CASING]: provided casing resolves to its own account, other casings to the lowercase account", async () => {
  const { lowercaseUser, mixedCaseUser, mixedCaseEmail } = await seedCaseVariantUsers();

  const resolveInviteTo = async (email: string) => {
    const { team } = await seedUser();
    const invite = await seedInvite({ email, teamId: team.id });

    await acceptInvite(invite.token);

    const userIds = await findMemberUserIds(team.id);

    return userIds.filter((userId) => [lowercaseUser.id, mixedCaseUser.id].includes(userId));
  };

  expect(await resolveInviteTo(mixedCaseEmail)).toEqual([mixedCaseUser.id]);
  expect(await resolveInviteTo(mixedCaseEmail.toUpperCase())).toEqual([lowercaseUser.id]);
  expect(await resolveInviteTo(mixedCaseEmail.toLowerCase())).toEqual([lowercaseUser.id]);
});

test("[USER][EMAIL_CASING]: team invite is accepted by the lowercase account, not its mixed-case twin", async () => {
  const { lowercaseUser, mixedCaseUser } = await seedCaseVariantUsers();
  const { team } = await seedUser();

  const invite = await seedInvite({ email: lowercaseUser.email, teamId: team.id });

  await acceptInvite(invite.token);

  const members = await db.query.teamMembers.findMany({
    where: and(
      eq(teamMembers.teamId, team.id),
      inArray(teamMembers.userId, [lowercaseUser.id, mixedCaseUser.id]),
    ),
  });

  expect(members.map((member) => member.userId)).toEqual([lowercaseUser.id]);
});

test("[USER][EMAIL_CASING]: admin can edit a mixed-case account that has a lowercase twin", async () => {
  const { mixedCaseUser, mixedCaseEmail } = await seedCaseVariantUsers();

  const adminApi = await newAdminApi();

  const updated = await callFate(adminApi, {
    kind: "mutation",
    name: "adminUser.update",
    input: {
      id: mixedCaseUser.id,
      name: "Renamed User",
      email: mixedCaseEmail,
    },
    select: ["id"],
  });

  expect(updated.ok).toBe(true);

  const updatedUser = assertFound(
    await db.query.users.findFirst({
      where: eq(users.id, mixedCaseUser.id),
    }),
    "user",
  );

  expect(updatedUser.name).toBe("Renamed User");
  expect(updatedUser.email).toBe(mixedCaseEmail);
});

test("[USER][EMAIL_CASING]: admin email change is stored lowercase", async () => {
  const { user } = await seedUser();

  const newEmail = `New.${nanoid()}@Test.Graffiti.com`;

  const adminApi = await newAdminApi();

  const updated = await callFate(adminApi, {
    kind: "mutation",
    name: "adminUser.update",
    input: {
      id: user.id,
      email: newEmail,
    },
    select: ["id"],
  });

  expect(updated.ok).toBe(true);

  const updatedUser = assertFound(
    await db.query.users.findFirst({
      where: eq(users.id, user.id),
    }),
    "user",
  );

  expect(updatedUser.email).toBe(newEmail.toLowerCase());
});
