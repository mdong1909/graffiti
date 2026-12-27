import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { z } from "zod";

const ZInviteRowsSchema = z.array(
  z
    .object({
      email: zEmail(),
      role: z.nativeEnum(EstateMemberRole),
      admin: z.enum(["", "NO", "YES"]),
    })
    .transform(({ email, role, admin }) => ({
      email,
      role,
      isAdmin: admin === "YES",
    })),
);

/**
 * The people to invite from a CSV file's rows of email, role and whether they are an admin, which may be left out.
 * Throws when any row is wrong, so nobody is invited as something the file didn't say.
 */
export const parseInviteRows = (rows: ReadonlyArray<ReadonlyArray<string>>) => {
  const people = rows.map(([email = "", role = "", admin = ""]) => ({
    email: email.trim(),
    role: role.trim().toUpperCase(),
    admin: admin.trim().toUpperCase(),
  }));

  return ZInviteRowsSchema.parse(people[0]?.role === "ROLE" ? people.slice(1) : people);
};
