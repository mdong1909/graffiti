import type { Field, Signature } from "@graffiti/shared/records/rows.ts";

import type * as schema from "./schema/index";

// Rows only the app reads. The ones packages and browser code share are in `@graffiti/shared/records/rows.ts`.
export type TeamProfile = typeof schema.teamProfiles.$inferSelect;
export type UserSecurityAuditLog = typeof schema.userSecurityAuditLogs.$inferSelect;
export type Webhook = typeof schema.webhooks.$inferSelect;
export type WebhookCall = typeof schema.webhookCalls.$inferSelect;
export type TeamMonthlyStat = typeof schema.teamMonthlyStats.$inferSelect;
export type DocumentData = typeof schema.documentDatas.$inferSelect;
export type DataContent = typeof schema.dataContents.$inferSelect;
export type TeamEmailVerification = typeof schema.teamEmailVerifications.$inferSelect;

export type FieldWithSignature = Field & {
  signature?: Signature | null;
};
