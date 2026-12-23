/**
 * Plain data and types shared by every entry: the shape of an app's Access service registry and
 * helpers derived from it. No `void/*` imports, so the browser and the Worker can both import it.
 * Code Node loads directly, like `vite.config.ts`, may only `import type` from it: Node won't strip
 * types from a package under `node_modules`.
 */

/**
 * Whether passing a service's Access check is all it takes to see its answers. `"access-only"`:
 * everyone who can use it sees the same (a catalog, an employee directory), so its caches are
 * shared by default. `"per-user"`: it has permissions of its own (Jira, Confluence, GitLab), so
 * its caches are per viewer unless one says how sharing is safe.
 */
export type ServicePermissions = "access-only" | "per-user";

/** One Access-protected service an app calls on people's behalf. Apps may add fields of their own. */
export type AccessServiceConfig = {
  /** Human-readable name used in UI and error messages. */
  label: string;
  /**
   * Whether people connect this service themselves, through the Access sign-in popup. Set it to
   * false once a service token covers every deployment: `ConnectableServiceId` then drops it, so
   * every connect prompt left for it fails to type-check.
   */
  userConnect: boolean;
  /**
   * People connect it only where the app lists its services (Graffiti's Integrations, Bastion's
   * Settings), and nothing else brings it up: no prompt, panel, tour or count names it, whether
   * it was never connected or its connection expired, and a connect
   * prompt for it fails to type-check (`PromptableServiceIdOf`). For a service most people never
   * need, such as one app connecting to another.
   */
  quiet?: boolean | undefined;
  /** Access-protected origin; the only origin this service's token is ever sent to. */
  origin: string;
  /** Env var the dev server fills from `cloudflared access token -app <origin>`. */
  devEnvKey: string;
  /**
   * Env vars holding an Access service token for this service. When both are set, the app calls
   * the service as itself and no one has to connect.
   */
  serviceTokenEnv: { clientId: string; clientSecret: string };
  /**
   * The service signs people in itself behind Access, with accounts of its own (Sentry, Grafana).
   * A 401 that isn't Access's own (`www-authenticate: Cloudflare-Access`) is then the service
   * refusing the person, not their token: the token is kept, and the response is returned so
   * the caller can say why.
   */
  appSignIn?: boolean | undefined;
  /**
   * Its permission model, which `service(id).cache(...)`'s scope follows from. Without it, every
   * cache names its scope.
   */
  permissions?: ServicePermissions | undefined;
  /**
   * Why a `per-user` service's service token is safe to use. A service token reads as the
   * service account, not as the person, so on a service with permissions of its own it would show
   * everyone what that account sees. It's ignored there unless this says why that's fine: the
   * service decides who's asking from another credential (Opal's bearer token), or the account
   * sees nothing any person couldn't.
   */
  serviceTokenReason?: string | undefined;
};

export type AccessServices = Readonly<Record<string, AccessServiceConfig>>;

/** Keeps the literal types of an app's registry, which the id types below are derived from. */
export function defineAccessServices<const Services extends AccessServices>(
  services: Services,
): Services {
  return services;
}

/**
 * `releaseManager` and `release-manager` → `RELEASE_MANAGER`: a service id as an env var prefix.
 * Mirrors `envPrefix`: an underscore for each `-`, and before a capital that follows a lowercase
 * letter or digit.
 */
type EnvPrefix<Id extends string, Previous extends string = ""> = string extends Id
  ? string
  : Id extends `${infer Char}${infer Rest}`
    ? Char extends "-"
      ? `_${EnvPrefix<Rest, Char>}`
      : `${Char extends Lowercase<Char>
          ? ""
          : Previous extends Lowercase<Previous> & Exclude<Previous, "" | "-" | "_">
            ? "_"
            : ""}${Uppercase<Char>}${EnvPrefix<Rest, Char>}`
    : "";

function envPrefix(id: string): string {
  return id
    .replaceAll(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replaceAll("-", "_")
    .toUpperCase();
}

/** The env vars `accessServiceEnvKeys` names for service `Id`. */
export type AccessServiceEnvKeys<Id extends string> = {
  devEnvKey: `${EnvPrefix<Id>}_ACCESS_TOKEN`;
  serviceTokenEnv: {
    clientId: `${EnvPrefix<Id>}_ACCESS_CLIENT_ID`;
    clientSecret: `${EnvPrefix<Id>}_ACCESS_CLIENT_SECRET`;
  };
};

/**
 * The env vars a registry entry reads its credentials from, named from its id, so every app sets
 * the same secrets for the same service: `people` reads its service token from
 * `PEOPLE_ACCESS_CLIENT_ID` and `PEOPLE_ACCESS_CLIENT_SECRET`, and a developer's own token from
 * `PEOPLE_ACCESS_TOKEN`. Spread it into the entry: `people: { ...accessServiceEnvKeys("people") }`.
 */
export function accessServiceEnvKeys<const Id extends string>(id: Id): AccessServiceEnvKeys<Id> {
  const prefix = envPrefix(id);
  // `EnvPrefix` spells out `envPrefix` in types, which the tests hold to the same answers.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return {
    devEnvKey: `${prefix}_ACCESS_TOKEN`,
    serviceTokenEnv: {
      clientId: `${prefix}_ACCESS_CLIENT_ID`,
      clientSecret: `${prefix}_ACCESS_CLIENT_SECRET`,
    },
  } as AccessServiceEnvKeys<Id>;
}

export type AccessServiceIdOf<Services extends AccessServices> = keyof Services & string;

/** Services people still connect themselves; the only ones a connect prompt can name. */
export type ConnectableServiceIdOf<Services extends AccessServices> = {
  [Id in AccessServiceIdOf<Services>]: Services[Id]["userConnect"] extends true ? Id : never;
}[AccessServiceIdOf<Services>];

/** Services people connect themselves that a prompt may ask for: every connectable one but the quiet. */
export type PromptableServiceIdOf<Services extends AccessServices> = {
  [Id in ConnectableServiceIdOf<Services>]: Services[Id] extends { quiet: true } ? never : Id;
}[ConnectableServiceIdOf<Services>];

/** Narrows untrusted input (route params, RPC arguments) to one of `services`' ids. */
export function accessServiceGuard<Services extends AccessServices>(
  services: Services,
): (value: unknown) => value is AccessServiceIdOf<Services> {
  return (value): value is AccessServiceIdOf<Services> =>
    typeof value === "string" && Object.hasOwn(services, value);
}

/** Narrows untrusted input to a service people connect themselves. */
export function connectableServiceGuard<Services extends AccessServices>(
  services: Services,
): (value: unknown) => value is ConnectableServiceIdOf<Services> {
  const isId = accessServiceGuard(services);
  // Keyed by the registry's own ids, not `AccessServices`' string index, so a read is defined.
  const servicesById: { readonly [Id in AccessServiceIdOf<Services>]: Services[Id] } = services;
  return (value): value is ConnectableServiceIdOf<Services> =>
    isId(value) && servicesById[value].userConnect;
}

/**
 * How an app authenticates to a service, in order of preference:
 * - `dev`: the developer's own `cloudflared` token (local dev only).
 * - `service`: an Access service token, so the app calls the service as itself.
 * - `user`: the signed-in person's token from the Access CLI popup flow, kept in their token store.
 */
export type AccessCredentialSource = "dev" | "service" | "user";

/**
 * How the signed-in person reaches each connectable service right now, shared with the browser;
 * a service missing from it isn't connected. Only `user` ones can be disconnected.
 */
export type AccessConnectionsOf<Id extends string> = Partial<Record<Id, AccessCredentialSource>>;

/** The result of polling an Access CLI login once. */
export type AccessPollResult =
  | { status: "pending" }
  | { status: "connected" }
  | { status: "expired" }
  | { status: "error"; message: string };

/**
 * What became of an Access token handed over for one person (`setToken`): kept, or refused
 * because it had expired, was someone else's (or named no one), or arrived in a demo request.
 */
export type AccessTokenHandover =
  | { status: "stored" }
  | { status: "refused"; reason: "expired" | "other-person" | "demo" };

/** A provider's token for one person, from an account connected through its own sign-in (OAuth). */
export type ConnectionToken = {
  accessToken: string;
  /** `null` when the provider doesn't expire tokens. */
  refreshToken: string | null;
  /** Milliseconds since the epoch, `null` when it doesn't expire. */
  expiresAt: number | null;
  refreshExpiresAt: number | null;
  /** The OAuth client it was issued to, for providers that register clients dynamically. */
  clientId?: string | undefined;
};

/**
 * What a JSON request came back with: the parsed body, a definite "not there" (404), or nothing
 * usable. A failure the service answered says its HTTP status, for the rare caller that tells a
 * refused request (400) from the service having trouble. It's absent when there was no response
 * (not connected, a network error, or Access turning the request away with a redirect, 401 or
 * 403) and when the body didn't parse.
 *
 * `reason: "unconnected"` marks a failure the viewer can fix by connecting: they have no
 * credential for the service, or it refused their token. It stays a `failed`, so a caller that
 * treats every failure alike (never keeping it for anyone else) needs no change.
 */
export type JsonResult<T> =
  | { status: "ok"; data: T }
  | { status: "missing" }
  | { status: "failed"; httpStatus?: number; reason?: "unconnected" };
