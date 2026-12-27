import type {
  accountTable,
  passkeyTable,
  sessionTable,
  twoFactorTable,
  userTable,
  verificationTable,
} from "../.void/better-auth-schema";
import type {
  accounts,
  passkeys,
  sessions,
  twoFactors,
  users,
  verifications,
} from "./schema/index";

// Fails the typecheck when a table mirrored in `schema/auth-tables.ts` no longer
// matches the one Void generates from `auth.ts`.
type IsSame<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

type Expect<T extends true> = T;

export type AuthTableMirrors = [
  Expect<IsSame<typeof verifications.$inferSelect, typeof verificationTable.$inferSelect>>,
  Expect<IsSame<typeof verifications.$inferInsert, typeof verificationTable.$inferInsert>>,
  Expect<IsSame<typeof users.$inferSelect, typeof userTable.$inferSelect>>,
  Expect<IsSame<typeof users.$inferInsert, typeof userTable.$inferInsert>>,
  Expect<IsSame<typeof sessions.$inferSelect, typeof sessionTable.$inferSelect>>,
  Expect<IsSame<typeof sessions.$inferInsert, typeof sessionTable.$inferInsert>>,
  Expect<IsSame<typeof accounts.$inferSelect, typeof accountTable.$inferSelect>>,
  Expect<IsSame<typeof accounts.$inferInsert, typeof accountTable.$inferInsert>>,
  Expect<IsSame<typeof twoFactors.$inferSelect, typeof twoFactorTable.$inferSelect>>,
  Expect<IsSame<typeof twoFactors.$inferInsert, typeof twoFactorTable.$inferInsert>>,
  Expect<IsSame<typeof passkeys.$inferSelect, typeof passkeyTable.$inferSelect>>,
  Expect<IsSame<typeof passkeys.$inferInsert, typeof passkeyTable.$inferInsert>>,
];
