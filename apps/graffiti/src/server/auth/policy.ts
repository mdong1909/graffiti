export const SESSION_LIFETIME_SECONDS = 60 * 60 * 24 * 30;

type ReadEnv = (key: string) => string | undefined;

type OAuthClient = {
  clientId: string;
  clientSecret: string;
};

/**
 * The sign-in providers the instance's env configures. Reads the `env.ts` keys, so `auth.ts` can build
 * it from the `env` it is handed and tests can build it from a plain object. It takes a reader because
 * that `env` mixes bindings in with the string values, and only strings are read.
 */
export const createAuthPolicy = (readEnv: ReadEnv) => {
  const read = (key: string) => {
    const value = readEnv(key);

    return value !== undefined && value.length > 0 ? value : undefined;
  };

  const isSet = (key: string) => read(key) === "true";

  const oauthClient = (idKey: string, secretKey: string): OAuthClient | undefined => {
    const clientId = read(idKey);
    const clientSecret = read(secretKey);

    if (!clientId || !clientSecret) {
      return undefined;
    }

    return { clientId, clientSecret };
  };

  const oidcWellKnown = read("OIDC_WELL_KNOWN");
  const oidcClient = oauthClient("OIDC_CLIENT_ID", "OIDC_CLIENT_SECRET");

  const oidc =
    oidcWellKnown && oidcClient
      ? {
          ...oidcClient,
          wellKnownUrl: oidcWellKnown,
          // An empty OIDC_PROMPT means "send none", an unset one means the provider default.
          prompt: readEnv("OIDC_PROMPT") === "" ? undefined : toOidcPrompt(read("OIDC_PROMPT")),
          skipEmailVerification: isSet("OIDC_SKIP_VERIFY"),
        }
      : undefined;

  return {
    google: oauthClient("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"),
    microsoft: oauthClient("MICROSOFT_CLIENT_ID", "MICROSOFT_CLIENT_SECRET"),
    oidc,
    turnstileSecretKey: read("TURNSTILE_SECRET_KEY"),
    trustedProviders: oidc?.skipEmailVerification ? ["oidc"] : [],
  };
};

/**
 * Whether `email` is in `allowedDomains`. An empty list allows any.
 */
export const isEmailDomainAllowed = (allowedDomains: Array<string>, email: string) => {
  if (allowedDomains.length === 0) {
    return true;
  }

  const domain = email.toLowerCase().split("@").pop();

  return domain !== undefined && allowedDomains.includes(domain);
};

const OIDC_PROMPTS = [
  "consent",
  "create",
  "login",
  "login consent",
  "none",
  "select_account",
  "select_account consent",
] as const;

const toOidcPrompt = (value: string | undefined) =>
  OIDC_PROMPTS.find((prompt) => prompt === value) ?? "select_account";
