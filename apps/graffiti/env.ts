import { boolean, defineEnv, email, number, oneOf, string, url } from 'void/env';

// A toggle is a boolean: "true", "false", "1" or "0". An empty value counts as unset. Keys with
// no `VITE_` prefix are server values; `VITE_*` keys are public and ship to the browser.
export default defineEnv({
  // The public origin of the app, used in links in emails, PDFs and redirects.
  APP_URL: url().optional(),
  // The sender for outgoing email. Leave unset on Void, which defaults it to the project's own
  // address; local dev has no such default, so `sendEmail` refuses mail without one.
  EMAIL_FROM: string().optional(),
  // Void's sign-in secret; set on the first deploy. Local dev needs none.
  BETTER_AUTH_SECRET: string().optional(),
  // E2E only: requests that send it in `x-auth-trusted-key` skip the auth rate limits.
  AUTH_TRUSTED_KEY: string().optional(),

  // Encrypts 2FA secrets, backup codes, OIDC client secrets and CSC tokens at rest.
  ENCRYPTION_KEY: string().optional(),
  // A separate key for `encryptSecondaryData` and the signed payloads in `crypto/sign.ts`.
  ENCRYPTION_SECONDARY_KEY: string().optional(),

  // Google OAuth client for "Sign in with Google".
  GOOGLE_CLIENT_ID: string().optional(),
  GOOGLE_CLIENT_SECRET: string().optional(),
  // Microsoft (Entra ID) OAuth client for "Sign in with Microsoft".
  MICROSOFT_CLIENT_ID: string().optional(),
  MICROSOFT_CLIENT_SECRET: string().optional(),
  // The instance-wide OIDC provider: its discovery document and client.
  OIDC_WELL_KNOWN: url().optional(),
  OIDC_CLIENT_ID: string().optional(),
  OIDC_CLIENT_SECRET: string().optional(),
  // The name on the OIDC sign-in button.
  OIDC_PROVIDER_LABEL: string().optional(),
  // "true" trusts the OIDC provider's email without graffiti's own verification.
  OIDC_SKIP_VERIFY: boolean().default(false),
  // The `prompt` sent to the OIDC provider; an empty string omits it.
  OIDC_PROMPT: string().optional(),

  // How documents are signed: a P12 certificate kept as a secret, or a remote CSC provider.
  SIGNING_TRANSPORT: oneOf(['local', 'csc']).optional(),
  // The local transport's P12 certificate, base64-encoded.
  SIGNING_P12_BASE64: string().optional(),
  // The passphrase of the P12 certificate.
  SIGNING_PASSPHRASE: string().optional(),
  // The CSC provider and the OAuth client graffiti holds with it.
  SIGNING_CSC_PROVIDER_BASE_URL: url().optional(),
  SIGNING_CSC_OAUTH_CLIENT_ID: string().optional(),
  SIGNING_CSC_OAUTH_CLIENT_SECRET: string().optional(),
  // The signature level new envelopes get on a CSC instance when the sender picks none.
  SIGNING_CSC_SIGNATURE_LEVEL: oneOf(['AES', 'QES']).optional(),
  // Comma-separated timestamp authority URLs; set, signatures get LTV and archival timestamps.
  SIGNING_TIMESTAMP_AUTHORITY: string().optional(),
  // The reason embedded in each PDF signature.
  SIGNING_REASON: string().optional(),
  // The contact info embedded in each PDF signature; defaults to APP_URL.
  SIGNING_CONTACT_INFO: string().optional(),
  // "true" signs with adbe.pkcs7.detached instead of ETSI.CAdES.detached. P4-L removes it.
  USE_LEGACY_SIGNING_SUBFILTER: boolean().default(false),

  // Cloudflare Turnstile: the secret the server verifies challenges with, and the public site key.
  TURNSTILE_SECRET_KEY: string().optional(),
  VITE_TURNSTILE_SITE_KEY: string().optional(),

  // "true" closes every way to sign up, or one of them.
  DISABLE_SIGNUP: boolean().default(false),
  DISABLE_EMAIL_PASSWORD_SIGNUP: boolean().default(false),
  DISABLE_GOOGLE_SIGNUP: boolean().default(false),
  DISABLE_MICROSOFT_SIGNUP: boolean().default(false),
  DISABLE_OIDC_SIGNUP: boolean().default(false),
  // Comma-separated email domains allowed to sign up; unset allows any.
  ALLOWED_SIGNUP_DOMAINS: string().optional(),
  // "true" closes every way to sign in, or one of them.
  DISABLE_SIGNIN: boolean().default(false),
  DISABLE_EMAIL_PASSWORD_SIGNIN: boolean().default(false),
  DISABLE_GOOGLE_SIGNIN: boolean().default(false),
  DISABLE_MICROSOFT_SIGNIN: boolean().default(false),
  DISABLE_OIDC_SIGNIN: boolean().default(false),
  // "true" keeps the sign-in page when OIDC is the only way in, instead of redirecting to it.
  DISABLE_OIDC_AUTO_REDIRECT: boolean().default(false),
  // "true" warns signers when a free-plan sender's account is under 48 hours old.
  SHOW_NEW_ACCOUNT_EMAIL_WARNING: boolean().default(false),

  // "true" shows Graffiti Cloud's billing, upsells and links, which a self-hosted instance has no use for.
  IS_GRAFFITI_CLOUD: boolean().default(false),
  // Links in the footer and on sign-up.
  TERMS_OF_SERVICE_URL: url().optional(),
  PRIVACY_POLICY_URL: url().optional(),
  IMPRINT_URL: url().optional(),

  // Upload limits in megabytes, shown in the browser and enforced on the server.
  VITE_DOCUMENT_SIZE_UPLOAD_LIMIT: number().default(50),
  VITE_CONTENT_IMAGE_SIZE_UPLOAD_LIMIT: number().default(10),

  // Comma-separated hosts whose webhooks may resolve to private addresses.
  WEBHOOK_SSRF_BYPASS_HOSTS: string().optional(),
  // The service account that takes over deleted users' documents; defaults to an address on the app's host.
  DELETED_SERVICE_ACCOUNT_EMAIL: email().optional(),
  // The service account that owns documents from before accounts existed; defaults to an address on the app's host.
  LEGACY_SERVICE_ACCOUNT_EMAIL: email().optional(),
  // "true" turns every rate limit off. Dev and E2E only.
  DANGEROUS_BYPASS_RATE_LIMITS: boolean().default(false),
});
