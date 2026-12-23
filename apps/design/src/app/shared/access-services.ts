/**
 * Allowlist of internal Cloudflare Access-protected services Graffiti can call
 * on a user's behalf, in the shape `@graffiti/shared/cloudflare-access/index.ts` takes, derived
 * from the service definitions in `src/shared/services/`.
 *
 * Plain data only: this module is imported by `vite.config.ts` (Node), the
 * browser, and the Worker, so it must not import `void/*` runtime modules, and
 * only types from `@graffiti/shared/cloudflare-access/index.ts`: Node won't strip types from
 * TypeScript under `node_modules`, where the package lives once it's published.
 */
import type {
  AccessConnectionsOf,
  AccessServiceConfig,
  AccessServiceIdOf,
  ConnectableServiceIdOf,
  PromptableServiceIdOf,
} from "@graffiti/shared/cloudflare-access/index.ts";

import { ACCESS_SERVICE_ENTRIES } from "./services/index.generated.ts";
/**
 * Every service behind Access, from its definition in `src/shared/services/` (`reach.kind:
 * "access"`), as `@graffiti/shared/cloudflare-access/index.ts` takes it. Add one with a definition, not here.
 */
export const ACCESS_SERVICES = ACCESS_SERVICE_ENTRIES satisfies Record<
  string,
  AccessServiceConfig & {
    /** What a connect prompt says connecting will show. */
    connectPrompt: string;
    /** A few words on what connecting shows, for the homepage's service cards. */
    unlocks: string;
  }
>;

export type AccessServiceId = AccessServiceIdOf<typeof ACCESS_SERVICES>;

/** Narrows untrusted input (route params, RPC arguments) to a registered service ID. */
export function isAccessServiceId(value: unknown): value is AccessServiceId {
  return typeof value === "string" && Object.hasOwn(ACCESS_SERVICES, value);
}

export const ACCESS_SERVICE_IDS: ReadonlyArray<AccessServiceId> =
  Object.keys(ACCESS_SERVICES).filter(isAccessServiceId);

/** Services people still connect themselves; the only ones a connect prompt can name. */
export type ConnectableServiceId = ConnectableServiceIdOf<typeof ACCESS_SERVICES>;

export function isConnectableService(value: unknown): value is ConnectableServiceId {
  return isAccessServiceId(value) && ACCESS_SERVICES[value].userConnect;
}

/**
 * The services a prompt, panel or tool may ask for: every connectable one but the quiet,
 * which only Integrations offers (`AccessReach.quiet`).
 */
export type PromptedServiceId = PromptableServiceIdOf<typeof ACCESS_SERVICES>;

/** Whether Graffiti asks for `id` where it's needed, rather than offering it only in Integrations. */
export function isPromptedService(id: ConnectableServiceId): id is PromptedServiceId {
  return !ACCESS_SERVICES[id].quiet;
}

export const CONNECTABLE_SERVICE_IDS: ReadonlyArray<ConnectableServiceId> =
  ACCESS_SERVICE_IDS.filter(isConnectableService);

/**
 * The services people connect that Graffiti asks for: every connectable one but the quiet,
 * for anything that counts what's left or connects it all.
 */
export const PROMPTED_SERVICE_IDS: ReadonlyArray<PromptedServiceId> =
  CONNECTABLE_SERVICE_IDS.filter(isPromptedService);

/**
 * How the signed-in user reaches each connectable service right now, shared with the
 * browser; a service missing from it isn't connected. Only `user` ones can be disconnected.
 */
export type AccessConnections = AccessConnectionsOf<ConnectableServiceId>;

/** Services the viewer connected whose token has since lapsed, with when (`accessLapses`). */
export type AccessLapses = Partial<Record<ConnectableServiceId, number>>;
