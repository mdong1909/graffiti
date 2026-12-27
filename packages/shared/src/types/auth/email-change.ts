import { z } from "zod";

export const EMAIL_CHANGE_MINUTES = 15;

const code = z
  .string()
  .trim()
  .regex(/^\d{8}$/, "Enter the 8 digits from the email.");

export const ZEmailChangeSchema = z.object({
  // Better Auth requires z.email() for password sign-in, even where we accept more addresses for mail.
  email: z.email().max(254).toLowerCase(),
});

export const ZEmailChangeToken = z.string().regex(/^[a-zA-Z0-9_-]{32}$/);

export const ZConfirmEmailChangeSchema = ZEmailChangeSchema.extend({
  currentCode: code,
  token: ZEmailChangeToken,
});

export type EmailChangeProof = z.infer<typeof ZConfirmEmailChangeSchema>;
