/// <reference types="@graffiti/tsconfig/process-env.d.ts" />

import { AppError, AppErrorCode } from '../errors/app-error';

declare global {
  interface Window {
    __ENV__?: Record<string, string | undefined>;
  }
}

type EnvKey = keyof NodeJS.ProcessEnv | (string & {});
type EnvValue<K extends EnvKey> = K extends keyof NodeJS.ProcessEnv ? NodeJS.ProcessEnv[K] : string | undefined;

export const env = <K extends EnvKey>(variable: K): EnvValue<K> => {
  if (typeof window !== 'undefined' && typeof window.__ENV__ === 'object') {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- EnvValue is a per-key view of the same untyped environment map.
    return window.__ENV__[variable as string] as EnvValue<K>;
  }

  const processValue = typeof process !== 'undefined' ? process?.env?.[variable] : undefined;
  const voidKey = VOID_ENV_KEYS[String(variable)];

  // In the Worker the values live under `env.ts`'s names. Node (scripts, E2E helpers, unit tests)
  // still sets the old names, so the old name wins whenever it is set.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- EnvValue is a per-key view of the same untyped environment map.
  return (processValue ?? (voidKey ? readVoidEnv(voidKey) : undefined)) as EnvValue<K>;
};

type RuntimeEnv = Record<string, string | undefined>;

let runtimeEnv: RuntimeEnv | undefined;

/**
 * Gives `env()` the values `void/env` holds under their new names. The app's first middleware calls
 * it, so packages never import `void/env`, whose types pull in `@cloudflare/workers-types` and
 * with it an `any` `Buffer` and `process` for every package that imports it.
 */
export const setRuntimeEnv = (values: RuntimeEnv) => {
  runtimeEnv = values;
};

const readVoidEnv = (key: string) => runtimeEnv?.[key];

/**
 * Read an env var and assert it is set and non-empty. Throws `error` when
 * provided, otherwise an `AppError(MISSING_ENV_VAR)` naming the missing
 * variable.
 *
 * Empty-string is treated as unset — a shell-supplied `FOO=` is functionally
 * equivalent to omission.
 */
export const requireEnv = <K extends EnvKey>(variable: K, error?: Error): NonNullable<EnvValue<K>> => {
  const value = env(variable);

  if (!value) {
    throw (
      error ??
      new AppError(AppErrorCode.MISSING_ENV_VAR, {
        message: `Required environment variable "${String(variable)}" is unset.`,
      })
    );
  }

  return value as NonNullable<EnvValue<K>>;
};

export const createPublicEnv = () => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => key.startsWith('NEXT_PUBLIC_'))),
  // Derived from the private URL so the public flag cannot drift from the
  // real server-side configuration. Placed last so it wins over any literal
  // env var with the same name.
  // The `? 'true' : 'false'` might seem dumb but it's because we're expecting env var strings.
  // Derived from the private transport so the client can detect CSC mode for
  // authoring UI gating without exposing the raw transport value.
  NEXT_PUBLIC_SIGNING_TRANSPORT_IS_CSC: process.env.NEXT_PRIVATE_SIGNING_TRANSPORT === 'csc' ? 'true' : 'false',
  // Derived from the private Vertex credentials so the client can gate AI
  // feature UI on a boolean.
  NEXT_PUBLIC_AI_FEATURES_ENABLED:
    process.env.GOOGLE_VERTEX_PROJECT_ID && process.env.GOOGLE_VERTEX_API_KEY ? 'true' : 'false',
  NEXT_PUBLIC_GOOGLE_SSO_ENABLED:
    process.env.NEXT_PRIVATE_GOOGLE_CLIENT_ID && process.env.NEXT_PRIVATE_GOOGLE_CLIENT_SECRET ? 'true' : 'false',
  NEXT_PUBLIC_MICROSOFT_SSO_ENABLED:
    process.env.NEXT_PRIVATE_MICROSOFT_CLIENT_ID && process.env.NEXT_PRIVATE_MICROSOFT_CLIENT_SECRET ? 'true' : 'false',
  NEXT_PUBLIC_OIDC_SSO_ENABLED:
    process.env.NEXT_PRIVATE_OIDC_WELL_KNOWN &&
    process.env.NEXT_PRIVATE_OIDC_CLIENT_ID &&
    process.env.NEXT_PRIVATE_OIDC_CLIENT_SECRET
      ? 'true'
      : 'false',
  NEXT_PUBLIC_OIDC_PROVIDER_LABEL: process.env.NEXT_PRIVATE_OIDC_PROVIDER_LABEL ?? '',
});

// VOID-WORKAROUND(env-shim): `env('NEXT_…')` reads the renamed keys in `apps/graffiti/env.ts`. P2-I
// codemods every call to `env.KEY` from `void/env` and deletes this map and the shim.
const VOID_ENV_KEYS: Partial<Record<string, string>> = {
  NEXT_PUBLIC_WEBAPP_URL: 'APP_URL',
  NEXT_PRIVATE_INTERNAL_WEBAPP_URL: 'INTERNAL_APP_URL',
  NEXT_PRIVATE_ENCRYPTION_KEY: 'ENCRYPTION_KEY',
  NEXT_PRIVATE_ENCRYPTION_SECONDARY_KEY: 'ENCRYPTION_SECONDARY_KEY',
  NEXT_PRIVATE_GOOGLE_CLIENT_ID: 'GOOGLE_CLIENT_ID',
  NEXT_PRIVATE_GOOGLE_CLIENT_SECRET: 'GOOGLE_CLIENT_SECRET',
  NEXT_PRIVATE_MICROSOFT_CLIENT_ID: 'MICROSOFT_CLIENT_ID',
  NEXT_PRIVATE_MICROSOFT_CLIENT_SECRET: 'MICROSOFT_CLIENT_SECRET',
  NEXT_PRIVATE_OIDC_WELL_KNOWN: 'OIDC_WELL_KNOWN',
  NEXT_PRIVATE_OIDC_CLIENT_ID: 'OIDC_CLIENT_ID',
  NEXT_PRIVATE_OIDC_CLIENT_SECRET: 'OIDC_CLIENT_SECRET',
  NEXT_PRIVATE_OIDC_PROVIDER_LABEL: 'OIDC_PROVIDER_LABEL',
  NEXT_PRIVATE_OIDC_SKIP_VERIFY: 'OIDC_SKIP_VERIFY',
  NEXT_PRIVATE_OIDC_PROMPT: 'OIDC_PROMPT',
  NEXT_PRIVATE_SIGNING_TRANSPORT: 'SIGNING_TRANSPORT',
  NEXT_PRIVATE_SIGNING_LOCAL_FILE_CONTENTS: 'SIGNING_P12_BASE64',
  NEXT_PRIVATE_SIGNING_PASSPHRASE: 'SIGNING_PASSPHRASE',
  NEXT_PRIVATE_SIGNING_CSC_PROVIDER_BASE_URL: 'SIGNING_CSC_PROVIDER_BASE_URL',
  NEXT_PRIVATE_SIGNING_CSC_OAUTH_CLIENT_ID: 'SIGNING_CSC_OAUTH_CLIENT_ID',
  NEXT_PRIVATE_SIGNING_CSC_OAUTH_CLIENT_SECRET: 'SIGNING_CSC_OAUTH_CLIENT_SECRET',
  NEXT_PRIVATE_SIGNING_CSC_SIGNATURE_LEVEL: 'SIGNING_CSC_SIGNATURE_LEVEL',
  NEXT_PRIVATE_SIGNING_TIMESTAMP_AUTHORITY: 'SIGNING_TIMESTAMP_AUTHORITY',
  NEXT_PRIVATE_SIGNING_REASON: 'SIGNING_REASON',
  NEXT_PUBLIC_SIGNING_CONTACT_INFO: 'SIGNING_CONTACT_INFO',
  NEXT_PRIVATE_USE_LEGACY_SIGNING_SUBFILTER: 'USE_LEGACY_SIGNING_SUBFILTER',
  NEXT_PRIVATE_TURNSTILE_SECRET_KEY: 'TURNSTILE_SECRET_KEY',
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: 'VITE_TURNSTILE_SITE_KEY',
  NEXT_PUBLIC_DISABLE_SIGNUP: 'DISABLE_SIGNUP',
  NEXT_PUBLIC_DISABLE_EMAIL_PASSWORD_SIGNUP: 'DISABLE_EMAIL_PASSWORD_SIGNUP',
  NEXT_PUBLIC_DISABLE_GOOGLE_SIGNUP: 'DISABLE_GOOGLE_SIGNUP',
  NEXT_PUBLIC_DISABLE_MICROSOFT_SIGNUP: 'DISABLE_MICROSOFT_SIGNUP',
  NEXT_PUBLIC_DISABLE_OIDC_SIGNUP: 'DISABLE_OIDC_SIGNUP',
  NEXT_PRIVATE_ALLOWED_SIGNUP_DOMAINS: 'ALLOWED_SIGNUP_DOMAINS',
  NEXT_PUBLIC_DISABLE_SIGNIN: 'DISABLE_SIGNIN',
  NEXT_PUBLIC_DISABLE_EMAIL_PASSWORD_SIGNIN: 'DISABLE_EMAIL_PASSWORD_SIGNIN',
  NEXT_PUBLIC_DISABLE_GOOGLE_SIGNIN: 'DISABLE_GOOGLE_SIGNIN',
  NEXT_PUBLIC_DISABLE_MICROSOFT_SIGNIN: 'DISABLE_MICROSOFT_SIGNIN',
  NEXT_PUBLIC_DISABLE_OIDC_SIGNIN: 'DISABLE_OIDC_SIGNIN',
  NEXT_PUBLIC_DISABLE_OIDC_AUTO_REDIRECT: 'DISABLE_OIDC_AUTO_REDIRECT',
  NEXT_PRIVATE_SHOW_NEW_ACCOUNT_EMAIL_WARNING: 'SHOW_NEW_ACCOUNT_EMAIL_WARNING',
  NEXT_PUBLIC_TERMS_OF_SERVICE_URL: 'TERMS_OF_SERVICE_URL',
  NEXT_PUBLIC_PRIVACY_POLICY_URL: 'PRIVACY_POLICY_URL',
  NEXT_PUBLIC_IMPRINT_URL: 'IMPRINT_URL',
  NEXT_PUBLIC_DOCUMENT_SIZE_UPLOAD_LIMIT: 'VITE_DOCUMENT_SIZE_UPLOAD_LIMIT',
  NEXT_PUBLIC_CONTENT_IMAGE_SIZE_UPLOAD_LIMIT: 'VITE_CONTENT_IMAGE_SIZE_UPLOAD_LIMIT',
  NEXT_PRIVATE_WEBHOOK_SSRF_BYPASS_HOSTS: 'WEBHOOK_SSRF_BYPASS_HOSTS',
  NEXT_PRIVATE_DELETED_SERVICE_ACCOUNT_EMAIL: 'DELETED_SERVICE_ACCOUNT_EMAIL',
  DANGEROUS_BYPASS_RATE_LIMITS: 'DANGEROUS_BYPASS_RATE_LIMITS',
};
