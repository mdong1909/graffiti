import { APIError } from 'better-auth/api';

export const SESSION_LIFETIME_SECONDS = 60 * 60 * 24 * 30;

type ReadEnv = (key: string) => string | undefined;

export type AuthMethod = 'email' | 'google' | 'microsoft' | 'oidc';

type OAuthClient = {
  clientId: string;
  clientSecret: string;
};

export type AuthPolicy = ReturnType<typeof createAuthPolicy>;

const AUTH_METHODS: Array<AuthMethod> = ['email', 'google', 'microsoft', 'oidc'];

const SIGNUP_FLAGS = {
  email: 'DISABLE_EMAIL_PASSWORD_SIGNUP',
  google: 'DISABLE_GOOGLE_SIGNUP',
  microsoft: 'DISABLE_MICROSOFT_SIGNUP',
  oidc: 'DISABLE_OIDC_SIGNUP',
} as const;

const SIGNIN_FLAGS = {
  email: 'DISABLE_EMAIL_PASSWORD_SIGNIN',
  google: 'DISABLE_GOOGLE_SIGNIN',
  microsoft: 'DISABLE_MICROSOFT_SIGNIN',
  oidc: 'DISABLE_OIDC_SIGNIN',
} as const;

// Every sign-in path Better Auth serves: the credential endpoints, the social redirect and its
// callback, and the generic OAuth redirect and its callback.
const SIGNIN_PATH_PREFIXES = ['/sign-in/', '/callback/', '/oauth2/callback/'];

/**
 * What the instance's env switches allow. Reads the new `env.ts` keys, so `auth.ts` can build it
 * from the `env` it is handed and tests can build it from a plain object. It takes a reader because
 * that `env` mixes bindings in with the string values, and only strings are read.
 */
export const createAuthPolicy = (readEnv: ReadEnv) => {
  const read = (key: string) => {
    const value = readEnv(key);

    return value !== undefined && value.length > 0 ? value : undefined;
  };

  const isSet = (key: string) => read(key) === 'true';

  const oauthClient = (idKey: string, secretKey: string): OAuthClient | undefined => {
    const clientId = read(idKey);
    const clientSecret = read(secretKey);

    if (!clientId || !clientSecret) {
      return undefined;
    }

    return { clientId, clientSecret };
  };

  const oidcWellKnown = read('OIDC_WELL_KNOWN');
  const oidcClient = oauthClient('OIDC_CLIENT_ID', 'OIDC_CLIENT_SECRET');

  const oidc =
    oidcWellKnown && oidcClient
      ? {
          ...oidcClient,
          wellKnownUrl: oidcWellKnown,
          // An empty OIDC_PROMPT means "send none", an unset one means the provider default.
          prompt: readEnv('OIDC_PROMPT') === '' ? undefined : toOidcPrompt(read('OIDC_PROMPT')),
          skipEmailVerification: isSet('OIDC_SKIP_VERIFY'),
        }
      : undefined;

  const isSignupEnabled = (method: AuthMethod) => !isSet('DISABLE_SIGNUP') && !isSet(SIGNUP_FLAGS[method]);

  const isSigninEnabled = (method: AuthMethod) => !isSet('DISABLE_SIGNIN') && !isSet(SIGNIN_FLAGS[method]);

  return {
    google: oauthClient('GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'),
    microsoft: oauthClient('MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET'),
    oidc,
    turnstileSecretKey: read('TURNSTILE_SECRET_KEY'),
    trustedProviders: oidc?.skipEmailVerification ? ['oidc'] : [],
    isSignupEnabled,
    isSigninEnabled,
    isSigninDisabledEverywhere: () => AUTH_METHODS.every((method) => !isSigninEnabled(method)),
    allowedSignupDomains: () =>
      (read('ALLOWED_SIGNUP_DOMAINS') ?? '')
        .split(',')
        .map((domain) => domain.trim().toLowerCase())
        .filter(Boolean),
  };
};

type SigninRequest = {
  path: string;
  providerId: string | undefined;
};

/**
 * Throws when the request starts or finishes a sign-in the instance has switched off. A sign-up
 * through a switched-off method is refused separately, by each provider's `disableSignUp`.
 */
export const assertSigninAllowed = (policy: AuthPolicy, { path, providerId }: SigninRequest) => {
  const isSigninPath = SIGNIN_PATH_PREFIXES.some((prefix) => path.startsWith(prefix));

  if (!isSigninPath) {
    return;
  }

  const method = getAuthMethod(path, providerId);

  if (method && policy.isSigninEnabled(method)) {
    return;
  }

  if (!method && !policy.isSigninDisabledEverywhere()) {
    return;
  }

  throw new APIError('FORBIDDEN', {
    code: 'SIGNIN_DISABLED',
    message: 'Sign in is disabled',
  });
};

const getAuthMethod = (path: string, providerId: string | undefined): AuthMethod | undefined => {
  if (path === '/sign-in/email') {
    return 'email';
  }

  const callbackProvider = path.split('/').at(-1);
  const provider = providerId ?? callbackProvider;

  return AUTH_METHODS.find((method) => method === provider);
};

/**
 * Whether `email` may create an account, by `ALLOWED_SIGNUP_DOMAINS`. An empty list allows any.
 */
export const isEmailDomainAllowed = (allowedDomains: Array<string>, email: string) => {
  if (allowedDomains.length === 0) {
    return true;
  }

  const domain = email.toLowerCase().split('@').pop();

  return domain !== undefined && allowedDomains.includes(domain);
};

const OIDC_PROMPTS = [
  'consent',
  'create',
  'login',
  'login consent',
  'none',
  'select_account',
  'select_account consent',
] as const;

const toOidcPrompt = (value: string | undefined) => OIDC_PROMPTS.find((prompt) => prompt === value) ?? 'select_account';
