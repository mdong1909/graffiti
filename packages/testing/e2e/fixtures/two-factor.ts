import { createHmac } from "node:crypto";

const CODE_PERIOD_MS = 30_000;

// The server derives these codes from ENCRYPTION_KEY, which Playwright loads from the app's `.env`.
// Node cannot import the server code (it needs the Worker's config source), so the derivation is repeated here.
const getEncryptionKey = () => {
  const key = process.env.ENCRYPTION_KEY;

  if (!key) {
    throw new Error("ENCRYPTION_KEY must be set in apps/graffiti/.env");
  }

  return key;
};

const generateHotp = (secret: Buffer, counter: number) => {
  const counterBytes = Buffer.alloc(8);

  counterBytes.writeBigUInt64BE(BigInt(counter));

  const digest = createHmac("sha1", secret).update(counterBytes).digest();
  const offset = (digest.at(-1) ?? 0) & 0xf;
  const binary = digest.readUInt32BE(offset) & 0x7f_ff_ff_ff;

  return String(binary % 1_000_000).padStart(6, "0");
};

const deriveSecret = (identity: string) =>
  createHmac("sha256", getEncryptionKey()).update(identity).digest();

type EmailTwoFactorOptions = {
  envelopeId: string;
  email: string;
};

export const generateEmailTwoFactorCode = (
  { envelopeId, email }: EmailTwoFactorOptions,
  now = Date.now(),
) => {
  const secret = deriveSecret(`email-2fa|v1|email:${email}|id:${envelopeId}`);

  return generateHotp(secret, Math.floor(now / CODE_PERIOD_MS));
};

type ExternalTwoFactorOptions = {
  envelopeId: string;
  recipientId: number;
};

export const generateExternalTwoFactorCode = (
  { envelopeId, recipientId }: ExternalTwoFactorOptions,
  now = Date.now(),
) => {
  const secret = deriveSecret(`external-2fa|v1|recipient:${recipientId}|id:${envelopeId}`);

  return generateHotp(secret, Math.floor(now / CODE_PERIOD_MS));
};
