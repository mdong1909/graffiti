import { AppError, AppErrorCode } from '../errors/app-error';
import { SignatureLevel } from '../types/signature-level';
import type { TSignatureLevel } from '../types/signature-level';
import { getConfig } from '../utils/config';

export const getDocumentUploadSizeLimit = () => getConfig().VITE_DOCUMENT_SIZE_UPLOAD_LIMIT || 50;

export const getAppUrl = () => getConfig().APP_URL ?? 'http://localhost:3000';

/**
 * The sub-path the app is served under (no trailing slash), e.g. "/ESign". Returns an empty string
 * when served at root. Taken from the pathname of the app URL.
 *
 * Avoid using this to build URLs, use {@link formatPath} instead. Reserve this
 * for cases where the raw prefix itself is needed, such as path comparisons.
 */
export const getBasePath = (): string => {
  try {
    return new URL(getAppUrl()).pathname.replace(/\/$/, '');
  } catch {
    return '';
  }
};

/**
 * Prefix a root-relative path with the app's base path.
 *
 * `formatPath('/api/trpc')` -> `/ESign/api/trpc` under sub-path hosting,
 * `/api/trpc` otherwise.
 */
export const formatPath = (path: string): string => {
  return `${getBasePath()}${path}`;
};

export const getSigningContactInfo = () => getConfig().SIGNING_CONTACT_INFO ?? getAppUrl();

export const getTermsOfServiceUrl = () =>
  getConfig().TERMS_OF_SERVICE_URL ?? (IS_GRAFFITI_CLOUD() ? 'https://documen.so/terms' : undefined);

export const getPrivacyPolicyUrl = () =>
  getConfig().PRIVACY_POLICY_URL ?? (IS_GRAFFITI_CLOUD() ? 'https://documen.so/privacy' : undefined);

export const getImprintUrl = () => getConfig().IMPRINT_URL;

export const shouldUseLegacySigningSubfilter = () => getConfig().USE_LEGACY_SIGNING_SUBFILTER === true;

/**
 * Whether this instance is Graffiti Cloud (managed SaaS).
 *
 * Used so we can show a different UI for Graffiti Cloud and self-hosted instances since
 * there are things like billing, upsells, documenso links, etc that don't make sense for self-hosted instances.
 */
export const IS_GRAFFITI_CLOUD = () => getConfig().IS_GRAFFITI_CLOUD === true;

// `void/ai` needs no credentials of its own, so every instance can run AI. A team still turns it on
// in its settings. The one caller, `document-preferences-form.tsx`, drops this when its page group
// is ported.
export const IS_AI_FEATURES_CONFIGURED = (): boolean => true;

export const getSigningTimestampAuthority = () => getConfig().SIGNING_TIMESTAMP_AUTHORITY;
export const getSigningReason = () => getConfig().SIGNING_REASON || 'Signed by Graffiti';

export const getSigningTransport = () => getConfig().SIGNING_TRANSPORT || 'local';

/**
 * Whether this Graffiti instance is running in CSC (Cloud Signature Consortium) mode.
 *
 * CSC mode routes signing through a third-party Trust Service Provider for
 * Advanced and Qualified Electronic Signatures (AES/QES). It is instance-wide
 * and mutually exclusive with the other signing transports.
 */
export const IS_INSTANCE_CSC_MODE = (): boolean => getConfig().SIGNING_TRANSPORT === 'csc';

/**
 * The default signature level applied to envelopes created on a CSC-mode
 * instance when the caller doesn't specify one (or asks for `SES` and the
 * resolver is in loose-coerce mode).
 *
 * Set via `SIGNING_CSC_SIGNATURE_LEVEL`; accepts `AES` or `QES`
 * only; defaults to `AES` when unset. An explicit `AES`/`QES` request on
 * envelope create still passes through unchanged — this constant only affects
 * the coerced default.
 *
 * Throws on an invalid value rather than silently falling back. A typo here
 * (e.g. `qes`) would otherwise silently downgrade qualified-tier instances
 * to advanced-tier, which has legal consequences.
 *
 * Only consulted on CSC-mode instances. Non-CSC instances always default to
 * `SES` regardless of this var.
 */
export const CSC_INSTANCE_SIGNATURE_LEVEL = (): TSignatureLevel => {
  // `env.ts` already rejects any other value; this stays for a source that does not validate.
  const value: string | undefined = getConfig().SIGNING_CSC_SIGNATURE_LEVEL;

  if (!value) {
    return SignatureLevel.AES;
  }

  if (value !== SignatureLevel.AES && value !== SignatureLevel.QES) {
    throw new AppError(AppErrorCode.NOT_SETUP, {
      message: `SIGNING_CSC_SIGNATURE_LEVEL must be '${SignatureLevel.AES}' or '${SignatureLevel.QES}', got '${value}'.`,
    });
  }

  return value;
};

export const MAX_POSTGRES_INT = 2_147_483_647;
