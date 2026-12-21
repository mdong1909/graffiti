import { AppError, AppErrorCode } from '../errors/app-error';

/**
 * Every setting package code reads, named as in `apps/graffiti/env.ts`. The app owns the schema
 * and the validators; this type is the part of it packages may see. Packages never import `void/env`
 * (its types leak Worker globals into every package program), so the app registers where the values
 * come from with {@link setConfigSource}.
 */
export type AppConfig = {
  readonly APP_URL?: string;
  readonly BETTER_AUTH_SECRET?: string;
  readonly ENCRYPTION_KEY?: string;
  readonly ENCRYPTION_SECONDARY_KEY?: string;
  readonly SIGNING_TRANSPORT?: 'local' | 'csc';
  readonly SIGNING_P12_BASE64?: string;
  readonly SIGNING_PASSPHRASE?: string;
  readonly SIGNING_CSC_PROVIDER_BASE_URL?: string;
  readonly SIGNING_CSC_OAUTH_CLIENT_ID?: string;
  readonly SIGNING_CSC_OAUTH_CLIENT_SECRET?: string;
  readonly SIGNING_CSC_SIGNATURE_LEVEL?: 'AES' | 'QES';
  readonly SIGNING_TIMESTAMP_AUTHORITY?: string;
  readonly SIGNING_REASON?: string;
  readonly SIGNING_CONTACT_INFO?: string;
  readonly USE_LEGACY_SIGNING_SUBFILTER?: boolean;
  readonly GOOGLE_CLIENT_ID?: string;
  readonly GOOGLE_CLIENT_SECRET?: string;
  readonly MICROSOFT_CLIENT_ID?: string;
  readonly MICROSOFT_CLIENT_SECRET?: string;
  readonly OIDC_WELL_KNOWN?: string;
  readonly OIDC_CLIENT_ID?: string;
  readonly OIDC_CLIENT_SECRET?: string;
  readonly OIDC_PROVIDER_LABEL?: string;
  readonly DISABLE_SIGNUP?: boolean;
  readonly DISABLE_EMAIL_PASSWORD_SIGNUP?: boolean;
  readonly DISABLE_GOOGLE_SIGNUP?: boolean;
  readonly DISABLE_MICROSOFT_SIGNUP?: boolean;
  readonly DISABLE_OIDC_SIGNUP?: boolean;
  readonly ALLOWED_SIGNUP_DOMAINS?: string;
  readonly DISABLE_SIGNIN?: boolean;
  readonly DISABLE_EMAIL_PASSWORD_SIGNIN?: boolean;
  readonly DISABLE_GOOGLE_SIGNIN?: boolean;
  readonly DISABLE_MICROSOFT_SIGNIN?: boolean;
  readonly DISABLE_OIDC_SIGNIN?: boolean;
  readonly DISABLE_OIDC_AUTO_REDIRECT?: boolean;
  readonly SHOW_NEW_ACCOUNT_EMAIL_WARNING?: boolean;
  readonly IS_GRAFFITI_CLOUD?: boolean;
  readonly TERMS_OF_SERVICE_URL?: string;
  readonly PRIVACY_POLICY_URL?: string;
  readonly IMPRINT_URL?: string;
  readonly VITE_TURNSTILE_SITE_KEY?: string;
  readonly VITE_DOCUMENT_SIZE_UPLOAD_LIMIT?: number;
  readonly VITE_CONTENT_IMAGE_SIZE_UPLOAD_LIMIT?: number;
  readonly WEBHOOK_SSRF_BYPASS_HOSTS?: string;
  readonly DELETED_SERVICE_ACCOUNT_EMAIL?: string;
  readonly LEGACY_SERVICE_ACCOUNT_EMAIL?: string;
};

/**
 * The settings the browser may see. Nothing here is a secret: the server sends them to the page as
 * shared data, and the layout hands them to {@link setConfigSource} in the browser.
 */
export type PublicConfig = Pick<
  AppConfig,
  | 'APP_URL'
  | 'SIGNING_TRANSPORT'
  | 'IS_GRAFFITI_CLOUD'
  | 'TERMS_OF_SERVICE_URL'
  | 'PRIVACY_POLICY_URL'
  | 'IMPRINT_URL'
  | 'VITE_TURNSTILE_SITE_KEY'
  | 'VITE_DOCUMENT_SIZE_UPLOAD_LIMIT'
  | 'VITE_CONTENT_IMAGE_SIZE_UPLOAD_LIMIT'
>;

let readConfig: () => AppConfig = () => ({});

/**
 * Where `getConfig()` reads from. The read happens at each call, never at import: in a Worker the
 * environment only exists inside a request, and a workflow or cron has its own.
 */
export const setConfigSource = (source: () => AppConfig) => {
  readConfig = source;
};

export const getConfig = (): AppConfig => {
  return readConfig();
};

/**
 * Copies the public keys out of the full config. Keys with no value are left out, so the result
 * survives JSON.
 */
export const pickPublicConfig = (config: AppConfig): PublicConfig => {
  const picked: { -readonly [K in keyof PublicConfig]: PublicConfig[K] } = {};

  if (config.APP_URL !== undefined) {
    picked.APP_URL = config.APP_URL;
  }

  if (config.SIGNING_TRANSPORT !== undefined) {
    picked.SIGNING_TRANSPORT = config.SIGNING_TRANSPORT;
  }

  if (config.IS_GRAFFITI_CLOUD !== undefined) {
    picked.IS_GRAFFITI_CLOUD = config.IS_GRAFFITI_CLOUD;
  }

  if (config.TERMS_OF_SERVICE_URL !== undefined) {
    picked.TERMS_OF_SERVICE_URL = config.TERMS_OF_SERVICE_URL;
  }

  if (config.PRIVACY_POLICY_URL !== undefined) {
    picked.PRIVACY_POLICY_URL = config.PRIVACY_POLICY_URL;
  }

  if (config.IMPRINT_URL !== undefined) {
    picked.IMPRINT_URL = config.IMPRINT_URL;
  }

  if (config.VITE_TURNSTILE_SITE_KEY !== undefined) {
    picked.VITE_TURNSTILE_SITE_KEY = config.VITE_TURNSTILE_SITE_KEY;
  }

  if (config.VITE_DOCUMENT_SIZE_UPLOAD_LIMIT !== undefined) {
    picked.VITE_DOCUMENT_SIZE_UPLOAD_LIMIT = config.VITE_DOCUMENT_SIZE_UPLOAD_LIMIT;
  }

  if (config.VITE_CONTENT_IMAGE_SIZE_UPLOAD_LIMIT !== undefined) {
    picked.VITE_CONTENT_IMAGE_SIZE_UPLOAD_LIMIT = config.VITE_CONTENT_IMAGE_SIZE_UPLOAD_LIMIT;
  }

  return picked;
};

/**
 * Reads a setting and asserts it is set and non-empty. Throws `error` when given, otherwise an
 * `AppError(MISSING_ENV_VAR)` naming the missing key.
 */
export const requireConfig = <K extends keyof AppConfig>(key: K, error?: Error): NonNullable<AppConfig[K]> => {
  const value = getConfig()[key];

  if (value === undefined || value === null || value === '') {
    throw (
      error ??
      new AppError(AppErrorCode.MISSING_ENV_VAR, {
        message: `Required environment variable "${key}" is unset.`,
      })
    );
  }

  return value;
};
