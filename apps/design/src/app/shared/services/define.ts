import type { ToolColor } from "@graffiti/shared/theme/color.ts";
/*
 * One definition per outside service Graffiti connects to, in `src/shared/services/<id>.service.ts`.
 * Everything else that lists services is generated from these files or derived from them: the
 * Access services and connections (`access-services.ts`, `connections.ts`), Integrations
 * and connect prompts and their looks, the status pill's services, the env keys, and
 * `docs/integrations.md`. Run `vpr services` after adding or changing one.
 *
 * Plain data only: the browser, the Worker and Node (`vite.config.ts`) all read these, so a
 * definition imports nothing at runtime, and names its icon rather than importing it. Its origin is
 * written here and `ORIGINS` takes it from the registry, so a new service is this one file.
 */
import type { SSR } from "@phosphor-icons/react";

/**
 * A Phosphor icon by its export name ("UserIcon"), or a Simple Icons mark by its ("siJira"). The
 * generated icon map imports it by that name, so a misspelled one fails to type-check there.
 * Phosphor first: a Simple Icons mark only for a brand Phosphor has no logo for, which
 * `defineService` checks.
 */
export type ServiceIcon = { phosphor: `${string}Icon` } | { simple: `si${string}` };

/**
 * Behind Cloudflare Access. Graffiti calls it with a service token when one is set
 * (`<ID>_ACCESS_CLIENT_ID` and `_SECRET`), with the developer's `cloudflared` token in local dev
 * (`<ID>_ACCESS_TOKEN`), and otherwise with a token each person connects in the Access sign-in
 * popup, while `userConnect` is true.
 */
export type AccessReach = {
  kind: "access";
  /** The Access team (account) in front of it, which issues its service token: `example`, `devtools`. */
  team: string;
  /** Whether people connect it themselves. False once a service token covers every deployment. */
  userConnect: boolean;
  /**
   * Graffiti never brings it up: people find it on Integrations, under Optional, and connect it
   * there or not at all. No prompt, panel, search row, tour step, header mark, Connect all, or
   * count names it, and when a connection expires only its Integrations page says so, with
   * Reconnect. For a service most people never use, such as Bastion. A `<ConnectPrompt>` for it
   * fails to type-check.
   */
  quiet?: true;
  /** It signs people in itself behind Access, with accounts of its own (Sentry, Grafana). */
  appSignIn?: boolean;
  /** What a connect prompt says connecting will show. */
  connectPrompt: string;
  /** A few words on what connecting shows, for the homepage's service cards. */
  unlocks: string;
};

/**
 * Its own sign-in (OAuth), with an adapter in `src/server/connections/<id>.ts` that keeps the
 * token or the identity it gives.
 */
export type ConnectionReach = {
  kind: "connection";
  connectPrompt: string;
  unlocks: string;
  /** Set when the homepage's connect panel asks for it too: what stays empty until it's connected. */
  homeDetail?: string;
  /** Its env keys, each with what it holds and where it comes from. */
  env: Readonly<Record<string, string>>;
  /** A token the dev server reads from the developer's own CLI when nothing else is set. */
  devToken?: {
    env: string;
    command: readonly [string, ...Array<string>];
    /** Env keys whose presence means the CLI isn't needed. */
    unlessSet: ReadonlyArray<string>;
  };
};

/**
 * Read through another service, which is what people connect: Google Calendar through the MCP
 * portal, PagerDuty through Backstage's proxy. It's still named where its data shows, since it's
 * where that data lives.
 */
export type ViaReach = {
  kind: "via";
  /** The id of the service Graffiti calls, which must be reached some other way than `via`. */
  service: string;
};

/** Not connected: recorded so everyone knows why, and what it would take. */
export type NoReach = { kind: "none" };

export type ServiceReach = AccessReach | ConnectionReach | ViaReach | NoReach;

/** Whether it works for someone, and what's in the way when it doesn't. */
export type ServiceState =
  /** Works for everyone with nothing to do. */
  | "works"
  /** Works once each person connects it. */
  | "connect"
  /** Can't be used yet: see `blockers`. */
  | "blocked";

/**
 * What Graffiti needs before people can connect it in one environment, read from the Worker's env
 * at runtime (`serviceAvailability`), so it turns on when the keys are set, with no flag to flip.
 * Where it isn't available, nothing outside Integrations and `/admin` mentions it: prompts, search
 * rows, and header marks leave it out, and homepage panels that need it are hidden. Integrations
 * lists it as not yet available with `reason`; the Worker never calls it.
 */
export type ServiceRequirement = {
  /**
   * The ways of reaching it, each the env keys it needs together: it's available once every key
   * of any one is set. Only keys its definition declares.
   */
  env: ReadonlyArray<readonly [string, ...Array<string>]>;
  /** Why it isn't available until then, said to everyone: "Needs a GitLab OAuth application…". */
  reason: string;
};

/** `@graffiti/shared/cache/index.ts`'s `TTL` tiers, by name: 30 seconds, 1 minute, 5 minutes, 1 hour, 24 hours. */
export type CacheTier = "live" | "short" | "standard" | "long" | "day";

/** The environments Graffiti runs in: deployed, and the dev server. */
export type ServiceEnvironment = "production" | "local";

/**
 * What Graffiti is waiting on, and who can give it. Admins read it on the service's Integrations
 * page, so all but `note` is in plain words.
 */
export type ServiceBlocker = {
  /** What's missing, without scopes or hosts: "A Sentry token that can read every project's errors". */
  need: string;
  /** The teams to ask, by their Backstage slugs, which the page draws as teams. */
  teams?: ReadonlyArray<string>;
  /** Who to ask that isn't a team in Backstage: "Access Management, in a ticket". */
  ask?: string;
  /** What only whoever asks needs: scopes, hosts, tickets, and docs. Written to `docs/integrations.md` alone. */
  note?: string;
  /** What it unblocks, if not everything, to follow "for": "code search without anyone connecting it". */
  unblocks?: string;
};

/**
 * Whether everyone who can use it sees the same answers, which decides how its answers are cached
 * (`accessService(id).cache` for an Access service). Says what's true of the service of record,
 * not of what Graffiti reads it through: PagerDuty is per-user though it's read through Backstage.
 */
export type ServicePermissions =
  /**
   * Passing its Access check is all it asks: answers are the same for everyone who can use it,
   * so caches are `shared` by default, and a `viewer` cache needs a `reason`.
   */
  | "access-only"
  /**
   * It has permissions of its own: answers are one viewer's, so caches are `viewer` by default,
   * and a `shared` cache is refused unless it has a `gate`, a `share` and a `reason`.
   */
  | "per-user";

export type ServiceDefinition = {
  /** Its id in code, URLs and stored connections. Never renamed once stored. */
  id: string;
  name: string;
  icon: ServiceIcon;
  color: ToolColor;
  /** Where it's listed among services: Connections, the status pill. Lower first. */
  order: number;
  /** What it is, one line, for docs and Help. */
  description: string;
  /**
   * Its origin, where people open it, which `ORIGINS` takes from here (keyed by its id in camelCase,
   * `mcp-portal` as `mcpPortal`). For an Access service, the only origin its token is sent to.
   */
  origin?: string;
  reach: ServiceReach;
  /** Whether its answers are the same for everyone who can use it. When unsure, `per-user`. */
  permissions: ServicePermissions;
  /**
   * The Jira components incidents against it are filed under. Set it when Graffiti counts its
   * calls to the service, which it does for any made through `callGuard`, so the status
   * pill lists it.
   */
  status?: {
    components: readonly [string, ...Array<string>];
    /** The origin Graffiti calls, when it isn't `origin` (GitHub's API); `origin` is where people open it. */
    calls?: string;
    /**
     * The `component` labels its alerts carry in Cloudflare's Alertmanager, for the alerts Status
     * shows beside it. Left out when its alerts carry none.
     */
    alerts?: readonly [string, ...Array<string>];
  };
  /**
   * What it needs to be available, per environment; without one for an environment, it always is
   * there. A connection that's blocked in an environment declares why.
   */
  requires?: Partial<Record<ServiceEnvironment, ServiceRequirement>>;
  /** How it works on deployed Graffiti, and in local dev. */
  production: { state: ServiceState; note?: string };
  local: { state: ServiceState; note?: string };
  /** What you must do once before Graffiti can read it as you, beyond connecting, said to everyone. */
  personMust?: string;
  /**
   * What Graffiti reads from it, a few words for its Integrations page: "Merge requests,
   * reviews, pipelines, and your to-do list". Every service Graffiti reaches says.
   */
  reads?: string;
  /**
   * How long Graffiti keeps its answers between requests: the shortest and the longest `TTL`
   * tier (`@graffiti/shared/cache/index.ts`) its caches use. Left out when nothing is kept. Change it with the
   * caches.
   */
  kept?: { shortest: CacheTier; longest: CacheTier };
  /**
   * Why it backs no search source or no activity (feed) source, or what one would take. Every
   * connected service is in search and activity where it can be: a test fails when one has
   * neither a source nor a note, or keeps a note once a source names it. For `docs/integrations.md`:
   * the app shows only what a service does today.
   */
  coverage?: { search?: string; activity?: string };
  blockers?: ReadonlyArray<ServiceBlocker>;
};

/** Phosphor's brand logos, by brand in lowercase: `github` for `GithubLogoIcon` (`SSR` lists every icon). */
type PhosphorLogo = Lowercase<
  keyof typeof SSR extends infer Name
    ? Name extends `${infer Brand}LogoIcon`
      ? Brand
      : never
    : never
>;

/** Refuses a Simple Icons mark for a brand Phosphor has a logo for. */
type PhosphorFirst<Definition extends ServiceDefinition> = Definition["icon"] extends {
  simple: `si${infer Brand}`;
}
  ? Lowercase<Brand> extends PhosphorLogo
    ? { icon: { phosphor: `${Brand}LogoIcon`; "Phosphor has a logo for it": never } }
    : unknown
  : unknown;

/**
 * Keeps a definition's literal types, which the generated registry's id types come from, and
 * fails to type-check when it names a Simple Icons mark for a brand Phosphor has a logo for.
 */
export function defineService<const Definition extends ServiceDefinition>(
  definition: Definition & PhosphorFirst<Definition>,
): Definition {
  return definition;
}
