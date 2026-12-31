import { toBuffer } from "@graffiti/server/buffer.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { setAvatarImage } from "../../../src/server/profile/set-avatar-image";
import { createTeamMemberInvites } from "../../../src/server/team/create-team-member-invites";
import { endMemberships } from "../../../src/server/team/end-memberships";
import { tellOfJoining } from "../../../src/server/team/tell-admins";
import { updateTeamSettings } from "../../../src/server/team/update-team-settings";
import { recordUserSecurityEvent } from "../../../src/server/user/record-user-security-event";
import { db } from "../../client";
import { estateGlobalSettings, users } from "../../schema/index";
import { seedTeamMembers } from "../teams";
import { assertFound } from "../utils";
import { drawBadge } from "./pictures";

export type Person = {
  id: number;
  name: string;
  email: string;
};

export type People = Record<"admin" | "agent" | "council" | "priya" | "marcus" | "daniel", Person>;

/** What the app keeps about the request behind a change. */
export const REQUEST = {
  source: "app",
  auth: "session",
  requestMetadata: {
    ipAddress: "203.0.113.7",
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15",
  },
} as const;

/** More people than the three accounts to sign in with, so names, faces and tags differ. */
export const addPeople = async (estateId: number): Promise<People> => {
  const [admin, agent, council] = await Promise.all(
    ["admin", "example", "council"].map(async (name) => await findPerson(`${name}@graffiti.test`)),
  );
  const [priya, marcus, daniel] = await seedTeamMembers({
    estateId,
    members: [
      {
        name: "Priya Example",
        email: "priya@graffiti.test",
        role: EstateMemberRole.COUNCIL,
        isAdmin: true,
      },
      {
        name: "Marcus Example",
        email: "marcus@graffiti.test",
        role: EstateMemberRole.AGENT,
      },
      {
        name: "Daniel Example",
        email: "daniel@graffiti.test",
        role: EstateMemberRole.AGENT,
      },
    ],
  });

  for (const [person, whatsappNumber, color] of [
    [priya, "+6580000001", "#8a4f7d"],
    [marcus, "+6580000002", "#2f6f73"],
  ] as const) {
    await db
      .update(users)
      .set({
        whatsappNumber,
      })
      .where(eq(users.id, person.id));
    await setAvatarImage({
      userId: person.id,
      target: {
        type: "user",
      },
      bytes: toBuffer(await drawBadge(person.name[0], color)).toString("base64"),
      requestMetadata: REQUEST,
    });
  }

  for (const { id } of [priya, marcus, daniel]) {
    await db.transaction(async (tx) => {
      await tellOfJoining(tx, { estateId, userId: id });
    });
  }

  return { admin, agent, council, priya, marcus, daniel };
};

/** Two people from a consultant, who see only what is shared with it. */
export const addConsultants = async (estateId: number, vendorId: string): Promise<Array<Person>> =>
  await seedTeamMembers({
    estateId,
    members: [
      {
        name: "Casey Example",
        email: "casey@graffiti.test",
        role: EstateMemberRole.CONTRACTOR,
        vendorId,
      },
      {
        name: "Robin Example",
        email: "robin@graffiti.test",
        role: EstateMemberRole.CONTRACTOR,
        vendorId,
      },
    ],
  });

/** Someone from another vendor on the same project. */
export const addContractor = async (
  estateId: number,
  vendorId: string,
  { name, email }: { name: string; email: string },
): Promise<Person> => {
  const [contractor] = await seedTeamMembers({
    estateId,
    members: [
      {
        name,
        email,
        role: EstateMemberRole.CONTRACTOR,
        vendorId,
      },
    ],
  });

  return contractor;
};

/** The estate's own details, and that new issues go to Marcus. */
export const fillInEstate = async (estateId: number, { admin, marcus }: People) => {
  await updateTeamSettings({
    userId: admin.id,
    estateId,
    data: {
      mcstNumber: "0000",
      issueOwnerId: marcus.id,
    },
  });
  // No page sets it.
  await db.update(estateGlobalSettings).set({
    filesEmail: "harbour-view@mail.graffiti.test",
  });
  await setAvatarImage({
    userId: admin.id,
    target: {
      type: "team",
      estateId,
    },
    bytes: toBuffer(await drawBadge("HV", "#1f5f8b")).toString("base64"),
    requestMetadata: REQUEST,
  });
};

export const invite = async (estateId: number, { admin }: People, email: string) => {
  await createTeamMemberInvites({
    userId: admin.id,
    userName: admin.name,
    estateId,
    invitations: [
      {
        email,
        role: EstateMemberRole.COUNCIL,
        isAdmin: false,
      },
    ],
  });
};

export const endMembership = async ({ admin }: People, person: Person) => {
  await endMemberships({
    userIds: [person.id],
    endedById: admin.id,
    requestMetadata: REQUEST,
  });
};

/** What the security page lists, from two places. */
export const signInAndOut = async (person: Person) => {
  const phone = {
    ipAddress: "198.51.100.24",
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  };

  for (const event of [
    { type: "SIGN_IN", ...REQUEST.requestMetadata },
    { type: "PASSWORD_UPDATE", ...REQUEST.requestMetadata },
    { type: "SIGN_IN_FAIL", ...phone },
    { type: "SIGN_IN", ...phone },
    { type: "SIGN_OUT", ...phone },
  ] as const) {
    await recordUserSecurityEvent({ userId: person.id, ...event });
  }
};

const findPerson = async (email: string): Promise<Person> =>
  assertFound(
    await db.query.users.findFirst({
      where: eq(users.email, email),
      columns: {
        id: true,
        name: true,
        email: true,
      },
    }),
    email,
  );
