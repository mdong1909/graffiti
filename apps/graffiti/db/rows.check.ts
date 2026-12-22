import type * as rows from "@graffiti/shared/records/rows.ts";

import type * as schema from "./schema/index";

// Fails the typecheck when a row written out in `packages/shared/src/records/rows.ts` no longer
// matches its table.
type IsSame<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

type Expect<T extends true> = T;

export type RowMirrors = [
  Expect<IsSame<rows.User, typeof schema.users.$inferSelect>>,
  Expect<IsSame<rows.Team, typeof schema.teams.$inferSelect>>,
  Expect<IsSame<rows.TeamMember, typeof schema.teamMembers.$inferSelect>>,
  Expect<IsSame<rows.TeamEmail, typeof schema.teamEmails.$inferSelect>>,
  Expect<IsSame<rows.TeamGlobalSettings, typeof schema.teamGlobalSettings.$inferSelect>>,
  Expect<IsSame<rows.Envelope, typeof schema.envelopes.$inferSelect>>,
  Expect<IsSame<rows.EnvelopeItem, typeof schema.envelopeItems.$inferSelect>>,
  Expect<IsSame<rows.EnvelopeAttachment, typeof schema.envelopeAttachments.$inferSelect>>,
  Expect<IsSame<rows.EnvelopeContent, typeof schema.envelopeContents.$inferSelect>>,
  Expect<IsSame<rows.DocumentMeta, typeof schema.documentMetas.$inferSelect>>,
  Expect<IsSame<rows.DocumentAuditLog, typeof schema.documentAuditLogs.$inferSelect>>,
  Expect<IsSame<rows.Recipient, typeof schema.recipients.$inferSelect>>,
  Expect<IsSame<rows.Field, typeof schema.fields.$inferSelect>>,
  Expect<IsSame<rows.Signature, typeof schema.signatures.$inferSelect>>,
];
