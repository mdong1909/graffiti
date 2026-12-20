import { GRAFFITI_ENCRYPTION_SECONDARY_KEY } from '@graffiti/lib/constants/crypto';
import { symmetricDecrypt, symmetricEncrypt } from '@graffiti/lib/universal/crypto';
import { z } from 'zod';

/**
 * Config keys that hold secret values across all transport types.
 *
 * Secrets are never sent back to the client, so on update an empty incoming
 * value means "keep the existing secret". This list lets the update route know
 * which fields to preserve when left blank.
 *
 * Keep in sync with the fields marked `Secret` in the schemas below.
 */
export const EMAIL_TRANSPORT_SECRET_KEYS = ['password', 'apiKey'] as const;

export const ZSmtpAuthConfigSchema = z.object({
  type: z.literal('SMTP_AUTH'),
  host: z.string().min(1),
  port: z.number().int().positive(),
  secure: z.boolean().default(false),
  ignoreTLS: z.boolean().default(false),
  username: z.string().optional(),
  password: z.string().optional(), // Secret — keep in sync with EMAIL_TRANSPORT_SECRET_KEYS.
  service: z.string().optional(),
});

export const ZSmtpApiConfigSchema = z.object({
  type: z.literal('SMTP_API'),
  host: z.string().min(1),
  port: z.number().int().positive(),
  secure: z.boolean().default(false),
  apiKey: z.string().min(1), // Secret — keep in sync with EMAIL_TRANSPORT_SECRET_KEYS.
  apiKeyUser: z.string().optional(),
});

export const ZResendConfigSchema = z.object({
  type: z.literal('RESEND'),
  apiKey: z.string().min(1), // Secret — keep in sync with EMAIL_TRANSPORT_SECRET_KEYS.
});

export const ZMailChannelsConfigSchema = z.object({
  type: z.literal('MAILCHANNELS'),
  apiKey: z.string().min(1), // Secret — keep in sync with EMAIL_TRANSPORT_SECRET_KEYS.
  endpoint: z.string().optional(),
});

export const ZEmailTransportConfigSchema = z.discriminatedUnion('type', [
  ZSmtpAuthConfigSchema,
  ZSmtpApiConfigSchema,
  ZResendConfigSchema,
  ZMailChannelsConfigSchema,
]);

export type TEmailTransportConfig = z.infer<typeof ZEmailTransportConfigSchema>;

/**
 * Non-secret view of a transport config (secret fields removed).
 *
 * Safe to return to the client so the edit form can pre-fill the connection
 * settings without exposing secrets.
 */
export const ZEmailTransportPublicConfigSchema = z.discriminatedUnion('type', [
  ZSmtpAuthConfigSchema.omit({ password: true }),
  ZSmtpApiConfigSchema.omit({ apiKey: true }),
  ZResendConfigSchema.omit({ apiKey: true }),
  ZMailChannelsConfigSchema.omit({ apiKey: true }),
]);

export type TEmailTransportPublicConfig = z.infer<typeof ZEmailTransportPublicConfigSchema>;

/**
 * Strips secret fields (see EMAIL_TRANSPORT_SECRET_KEYS) from a transport
 * config, returning only the non-secret connection settings.
 */
export const toPublicEmailTransportConfig = (config: TEmailTransportConfig): TEmailTransportPublicConfig => {
  // The public schemas omit the secret keys, and zod strips keys a schema does not declare.
  return ZEmailTransportPublicConfigSchema.parse(config);
};

export const encryptEmailTransportConfig = (config: TEmailTransportConfig): string => {
  if (!GRAFFITI_ENCRYPTION_SECONDARY_KEY) {
    throw new Error('Missing encryption key');
  }

  return symmetricEncrypt({
    key: GRAFFITI_ENCRYPTION_SECONDARY_KEY,
    data: JSON.stringify(config),
  });
};

export const decryptEmailTransportConfig = (encrypted: string): TEmailTransportConfig => {
  if (!GRAFFITI_ENCRYPTION_SECONDARY_KEY) {
    throw new Error('Missing encryption key');
  }

  const decrypted = Buffer.from(symmetricDecrypt({ key: GRAFFITI_ENCRYPTION_SECONDARY_KEY, data: encrypted })).toString(
    'utf8',
  );

  return ZEmailTransportConfigSchema.parse(JSON.parse(decrypted));
};
