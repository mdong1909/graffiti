/*
 * What the generated registry (`index.generated.ts`) builds from each definition: the entry
 * `@graffiti/shared/cloudflare-access/index.ts` takes for an Access service, a connection's entry, and a status
 * pill row. Generic, so the literal types the id unions are derived from come through.
 */
import type { AccessReach, ConnectionReach, ServiceDefinition } from "./define.ts";

/** The env keys an Access service's credentials are read from, named after its id. */
export type AccessEnvKeys = {
  devEnvKey: string;
  serviceTokenEnv: { clientId: string; clientSecret: string };
};

/** An Access service as `@graffiti/shared/cloudflare-access/index.ts` takes it, with its prompt copy. */
export type AccessEntry<
  Definition extends ServiceDefinition & { reach: AccessReach; origin: string },
  Keys extends AccessEnvKeys,
> = {
  label: Definition["name"];
  userConnect: Definition["reach"]["userConnect"];
  /** Connected only from Integrations, and never asked for (`AccessReach.quiet`). */
  quiet: Definition["reach"] extends { quiet: true } ? true : false;
  /** Decides whether `accessService(id).cache` shares answers or keeps them per viewer. */
  permissions: Definition["permissions"];
  origin: Definition["origin"];
  devEnvKey: Keys["devEnvKey"];
  serviceTokenEnv: Keys["serviceTokenEnv"];
  appSignIn: boolean;
  connectPrompt: string;
  unlocks: string;
};

export function accessEntry<
  const Definition extends ServiceDefinition & { reach: AccessReach; origin: string },
  const Keys extends AccessEnvKeys,
>(definition: Definition, keys: Keys): AccessEntry<Definition, Keys> {
  return {
    label: definition.name,
    userConnect: definition.reach.userConnect,
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the type spells out this check
    quiet: (definition.reach.quiet === true) as AccessEntry<Definition, Keys>["quiet"],
    permissions: definition.permissions,
    origin: definition.origin,
    devEnvKey: keys.devEnvKey,
    serviceTokenEnv: keys.serviceTokenEnv,
    appSignIn: definition.reach.appSignIn ?? false,
    connectPrompt: definition.reach.connectPrompt,
    unlocks: definition.reach.unlocks,
  };
}

/** What Integrations and prompts show of an account people connect. */
export type ConnectionEntry = {
  label: string;
  connectPrompt: string;
  unlocks: string;
  /** Set when the homepage's connect panel asks for it too: what stays empty until it's connected. */
  homeDetail?: string | undefined;
};

export function connectionEntry(
  definition: ServiceDefinition & { reach: ConnectionReach },
): ConnectionEntry {
  const { connectPrompt, unlocks, homeDetail } = definition.reach;
  return { label: definition.name, connectPrompt, unlocks, homeDetail };
}

/** A row of the status pill's popover: the origin Graffiti calls, and where people open it. */
export type ServiceStatusEntry<
  Definition extends ServiceDefinition & {
    origin: string;
    status: { components: ReadonlyArray<string> };
  },
> = {
  id: Definition["id"];
  name: Definition["name"];
  components: Definition["status"]["components"];
  calls: string;
  opens: string;
  /** Its alerts' `component` labels; empty when they carry none. */
  alerts: ReadonlyArray<string>;
};

export function serviceStatusEntry<
  const Definition extends ServiceDefinition & {
    origin: string;
    status: {
      components: readonly [string, ...Array<string>];
      calls?: string;
      alerts?: ReadonlyArray<string>;
    };
  },
>(definition: Definition): ServiceStatusEntry<Definition> {
  return {
    id: definition.id,
    name: definition.name,
    components: definition.status.components,
    calls: definition.status.calls ?? definition.origin,
    opens: definition.origin,
    alerts: definition.status.alerts ?? [],
  };
}

/**
 * The service to connect for `definition`: the one it's read through, or itself. A header mark
 * for Google Calendar connects the MCP portal.
 */
export function connectTarget(definition: ServiceDefinition): string {
  return definition.reach.kind === "via" ? definition.reach.service : definition.id;
}
