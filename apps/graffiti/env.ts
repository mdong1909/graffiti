import { boolean, defineEnv, number, oneOf, string, url } from "void/env";

// A toggle is a boolean: "true", "false", "1" or "0". An empty value counts as unset. Keys with
// no `VITE_` prefix are server values; `VITE_*` keys are public and ship to the browser.
export default defineEnv({
  // The public origin of the app, used in links in emails, PDFs and redirects.
  APP_URL: url().optional(),
  // The sender for outgoing email. Leave unset on Void, which defaults it to the project's own
  // address; local dev has no such default, so `sendEmail` refuses mail without one.
  EMAIL_FROM: string().optional(),
  // Where the estate receives email: `<project slug or alias>@<the platform's mail domain>`. Unset, all email is refused.
  ESTATE_EMAIL: string().optional(),
  // Void's sign-in secret; set on the first deploy. Local dev needs none.
  BETTER_AUTH_SECRET: string().optional(),
  // Lets whoever holds it create the estate and its first admin at `/setup`: a random value of at least 16
  // characters. It does nothing once there is an estate, so delete it then.
  SETUP_KEY: string().optional(),
  // Dev and E2E only: requests that send it in `x-auth-trusted-key` skip the auth rate limits and may write the
  // seeded files, which the dev server does as it starts. A build ignores it.
  AUTH_TRUSTED_KEY: string().optional(),

  // E2E only: a stand-in for ACRA's register on data.gov.sg, which is asked who has a vendor's UEN.
  ACRA_REGISTER_URL: url().optional(),

  // Encrypts 2FA secrets, backup codes and CSC tokens at rest.
  ENCRYPTION_KEY: string().optional(),
  // A separate key for `encryptSecondaryData`.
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
  SIGNING_TRANSPORT: oneOf(["local", "csc"]).optional(),
  // The local transport's P12 certificate, base64-encoded.
  SIGNING_P12_BASE64: string().optional(),
  // The passphrase of the P12 certificate.
  SIGNING_PASSPHRASE: string().optional(),
  // The CSC provider and the OAuth client graffiti holds with it.
  SIGNING_CSC_PROVIDER_BASE_URL: url().optional(),
  SIGNING_CSC_OAUTH_CLIENT_ID: string().optional(),
  SIGNING_CSC_OAUTH_CLIENT_SECRET: string().optional(),
  // The signature level new envelopes get on a CSC instance when the sender picks none.
  SIGNING_CSC_SIGNATURE_LEVEL: oneOf(["AES", "QES"]).optional(),
  // Comma-separated timestamp authority URLs; set, signatures get LTV and archival timestamps.
  SIGNING_TIMESTAMP_AUTHORITY: string().optional(),
  // The reason embedded in each PDF signature.
  SIGNING_REASON: string().optional(),
  // The contact info embedded in each PDF signature; defaults to APP_URL.
  SIGNING_CONTACT_INFO: string().optional(),

  // Cloudflare Turnstile: the secret the server verifies challenges with, and the public site key.
  TURNSTILE_SECRET_KEY: string().optional(),
  VITE_TURNSTILE_SITE_KEY: string().optional(),

  // Upload limits in megabytes, shown in the browser and enforced on the server.
  VITE_DOCUMENT_SIZE_UPLOAD_LIMIT: number().default(50),
  VITE_CONTENT_IMAGE_SIZE_UPLOAD_LIMIT: number().default(10),

  // "true" has the AI categorize uploads in development too, on the Cloudflare account `void cloudflare login` signed in
  // to. A build always does.
  CATEGORIZE_UPLOADS_IN_DEV: boolean().default(false),
  // The same for drafting issue updates from pasted text.
  DRAFT_ISSUES_IN_DEV: boolean().default(false),
  // The same for writing down what someone says about an issue.
  TRANSCRIBE_IN_DEV: boolean().default(false),

  // "true" turns every rate limit off. Dev and E2E only: a build ignores it.
  DANGEROUS_BYPASS_RATE_LIMITS: boolean().default(false),
});
