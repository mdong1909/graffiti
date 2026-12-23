import { connectTargetOf, serviceState } from "../../client/services/serviceRows.ts";
import type { AccountStatus, ServiceRow } from "../../client/services/serviceRows.ts";
/*
 * Where each service stands for the viewer, and what it powers, worked out from the service
 * registry. Plain logic, so the Integrations pages, the account menu's count, and tests read it
 * the same way.
 */
import type { ServiceDefinition, ServiceEnvironment } from "../../shared/services/define.ts";
import { orderServices } from "../../shared/services/generate.ts";
import { SERVICE_IDS, SERVICES } from "../../shared/services/index.generated.ts";
import type { ServiceId } from "../../shared/services/index.generated.ts";

/** Where a service stands for the viewer. */
export type IntegrationState =
  /** The viewer connected it, or Graffiti reaches it as them already. */
  | "connected"
  /** Graffiti reaches it without anyone connecting it. */
  | "works"
  /** The viewer can connect it, and hasn't. */
  | "connect"
  /** A quiet service the viewer hasn't connected, which nothing asks them to. */
  | "optional"
  /** A quiet service the viewer connected whose token has since lapsed: Reconnect. */
  | "lapsed"
  /** Nobody can connect it here yet: `reason` says why. */
  | "unavailable";

export type Integration = {
  id: ServiceId;
  state: IntegrationState;
  /** Why it isn't available here; null otherwise or when its definition doesn't say. */
  reason: string | null;
  /** What connecting it connects: itself, or the service it's read through. */
  connect: ServiceId;
  /** When its token lapsed, while it's `lapsed`; null otherwise. */
  lapsedAt: number | null;
};

/** Quiet services the viewer connected whose token has since lapsed, with when. */
export type IntegrationLapses = Readonly<Partial<Record<string, number>>>;

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/**
 * Why a service isn't available in `environment`, from its definition: what it requires there,
 * else what it's waiting on first, else its note.
 */
export function unavailableReason(
  definition: ServiceDefinition,
  environment: ServiceEnvironment,
): string | null {
  const blocker = definition.blockers?.[0];
  return (
    definition.requires?.[environment]?.reason ??
    (blocker ? `Needs ${lowerFirst(blocker.need)}.` : null) ??
    definition[environment].note ??
    null
  );
}

/**
 * Where a service stands, from its definition and `row` (`serviceState`, which follows `via`
 * and reads the viewer's connections). A service its definition marks blocked here is
 * unavailable whatever its connections say, unless it (or the service it's read through)
 * declares `requires` for this environment: then the env decides, at runtime.
 */
export function integrationOf(
  definition: ServiceDefinition,
  through: ServiceDefinition,
  row: ServiceRow,
  environment: ServiceEnvironment,
  lapsed: IntegrationLapses = {},
): Integration {
  const result = (
    state: IntegrationState,
    reason: string | null = null,
    lapsedAt: number | null = null,
  ): Integration => ({
    id: row.id,
    state,
    reason,
    connect: row.connect,
    lapsedAt,
  });
  if (definition.reach.kind === "none") {
    return result("unavailable", unavailableReason(definition, environment));
  }
  const decidedByEnv =
    definition.requires?.[environment] !== undefined ||
    through.requires?.[environment] !== undefined;
  if (definition[environment].state === "blocked" && !decidedByEnv) {
    return result("unavailable", unavailableReason(definition, environment));
  }
  switch (row.state) {
    case "connect":
      return result("connect");
    case "optional": {
      const lapsedAt = lapsed[row.connect];
      return lapsedAt === undefined ? result("optional") : result("lapsed", null, lapsedAt);
    }
    case "connected":
      return result("connected");
    case "unavailable":
      return result("unavailable", row.reason ?? unavailableReason(definition, environment));
    case "known":
      return result("works");
  }
}

/** Every service, in the registry's order. */
export const INTEGRATION_DEFINITIONS: ReadonlyArray<ServiceDefinition> = orderServices(
  Object.values(SERVICES),
);

/**
 * Where every service stands for one viewer, in the registry's order: `unconnected` lists the
 * Access services they haven't connected, quiet ones included, `unavailable` those Graffiti
 * can't use here, `accounts` is `Viewer.connections`, and `lapsed` the services whose token
 * lapsed while connected.
 */
export function integrationsFor(
  unconnected: ReadonlyArray<string>,
  unavailable: ReadonlyArray<string>,
  accounts: ReadonlyArray<AccountStatus>,
  environment: ServiceEnvironment,
  lapsed: IntegrationLapses = {},
): Array<Integration> {
  return INTEGRATION_DEFINITIONS.flatMap((definition) => {
    const id = SERVICE_IDS.find((each) => each === definition.id);
    if (!id) {
      return [];
    }
    const through: ServiceDefinition = SERVICES[connectTargetOf(id)];
    return [
      integrationOf(
        definition,
        through,
        serviceState(id, unconnected, unavailable, accounts),
        environment,
        lapsed,
      ),
    ];
  });
}

/**
 * What connecting everything left would connect: the service each integration waiting on the
 * viewer is connected through, once each, in the order given. Unavailable ones never wait.
 */
export function connectTargets(integrations: ReadonlyArray<Integration>): Array<ServiceId> {
  return [
    ...new Set(
      integrations.flatMap((integration) =>
        integration.state === "connect" ? [integration.connect] : [],
      ),
    ),
  ];
}

export type IntegrationGroups = {
  needsYou: Array<Integration>;
  connected: Array<Integration>;
  /** Quiet services the viewer hasn't connected, which nothing else offers or counts. */
  optional: Array<Integration>;
  unavailable: Array<Integration>;
};

/**
 * The Integrations page's groups, each in the order given. A lapsed quiet service stays under
 * Connected, with Reconnect, since the viewer chose it.
 */
export function groupIntegrations(integrations: ReadonlyArray<Integration>): IntegrationGroups {
  return {
    needsYou: integrations.filter((each) => each.state === "connect"),
    connected: integrations.filter(
      (each) => each.state === "connected" || each.state === "works" || each.state === "lapsed",
    ),
    optional: integrations.filter((each) => each.state === "optional"),
    unavailable: integrations.filter((each) => each.state === "unavailable"),
  };
}

/** A tool, search, or activity source, and the services it reads. */
export type ServiceUser = { label: string; services: ReadonlyArray<string> };

/** What a service powers: the tools whose pages read it, and its search and activity sources. */
export type Powers = { tools: Array<string>; search: Array<string>; activity: Array<string> };

function using(id: string, users: ReadonlyArray<ServiceUser>): Array<string> {
  return users.flatMap((user) => (user.services.includes(id) ? [user.label] : []));
}

export function powersOf(
  id: string,
  sources: {
    tools: ReadonlyArray<ServiceUser>;
    search: ReadonlyArray<ServiceUser>;
    activity: ReadonlyArray<ServiceUser>;
  },
): Powers {
  return {
    tools: using(id, sources.tools),
    search: using(id, sources.search),
    activity: using(id, sources.activity),
  };
}

/**
 * The service a path names: `/integrations/gitlab`, a full Graffiti URL to it, or a bare id or
 * name ("GitLab"). Null when it names none.
 */
export function integrationFromInput(
  input: string,
  definitions: ReadonlyArray<Pick<ServiceDefinition, "id" | "name">>,
): string | null {
  let text = input.trim();
  try {
    text = new URL(text).pathname;
  } catch {
    // Not a URL: an id, a name, or a path.
  }
  const last = text.replace(/\/+$/u, "").split("/").at(-1) ?? "";
  let name = last;
  try {
    name = decodeURIComponent(last);
  } catch {
    // Malformed escapes: match it as written.
  }
  const wanted = name.toLowerCase();
  const found = definitions.find(
    (definition) =>
      definition.id.toLowerCase() === wanted || definition.name.toLowerCase() === wanted,
  );
  return found?.id ?? null;
}
