import { isConnectableService, isPromptedService } from "../../shared/access-services.ts";
import { isConnectionId } from "../../shared/connections.ts";
import { connectTarget } from "../../shared/services/derive.ts";
import { SERVICE_IDS, SERVICES } from "../../shared/services/index.generated.ts";
import type { ServiceId } from "../../shared/services/index.generated.ts";

/**
 * Where a service stands for the viewer: connected, waiting to be connected, a quiet service
 * they haven't connected (which nothing asks for), not connectable here (with why), or `known`
 * when Graffiti reaches it some other way or its state hasn't loaded.
 */
export type ServiceState = "connected" | "connect" | "optional" | "unavailable" | "known";

export type ServiceRow = {
  id: ServiceId;
  state: ServiceState;
  /** Why it can't be connected here, from its definition's `requires`; null otherwise. */
  reason: string | null;
  /** What connecting it connects: itself, or the service it's read through (`via`). */
  connect: ServiceId;
};

/** An account's state as `Viewer.connections` reads it. */
export type AccountStatus = {
  id: string;
  connected: boolean;
  available: boolean;
  reason: string | null;
};

const RANK: Record<ServiceState, number> = {
  connect: 0,
  connected: 1,
  known: 1,
  optional: 2,
  unavailable: 2,
};

/** The service connecting `service` connects: the one it's read through, or itself. */
export function connectTargetOf(service: ServiceId): ServiceId {
  const target = connectTarget(SERVICES[service]);
  return SERVICE_IDS.find((id) => id === target) ?? service;
}

/**
 * Whether a prompt for `ids` has nothing it could ask for: it asks for something, and every one
 * is a service Graffiti can't use here (`useUnavailableServices`).
 */
export function onlyUnavailable(
  ids: ReadonlyArray<string>,
  unavailable: ReadonlyArray<string>,
): boolean {
  return ids.length > 0 && ids.every((id) => unavailable.includes(id));
}

/** `ids` without the services Graffiti can't use here (`useUnavailableServices`). */
export function availableOnly<Id extends string>(
  ids: ReadonlyArray<Id>,
  unavailable: ReadonlyArray<string>,
): Array<Id> {
  return ids.filter((id) => !unavailable.includes(id));
}

/**
 * Where `service` stands, following `via` to the service it's read through. `unconnected`
 * lists the Access services the viewer hasn't connected (a quiet one among them is
 * `optional`, not `connect`; leave quiet ones out where only prompted ones matter), `unavailable`
 * those Graffiti can't use here (`useUnavailableServices`), and `accounts` is null while the viewer's accounts load.
 */
export function serviceState(
  service: ServiceId,
  unconnected: ReadonlyArray<string>,
  unavailable: ReadonlyArray<string>,
  accounts: ReadonlyArray<AccountStatus> | null,
): ServiceRow {
  const connect = connectTargetOf(service);
  const row = (state: ServiceState, reason: string | null = null): ServiceRow => ({
    id: service,
    state,
    reason,
    connect,
  });
  if (unavailable.includes(service) || unavailable.includes(connect)) {
    const status = accounts?.find((candidate) => candidate.id === connect);
    return row("unavailable", status?.reason ?? null);
  }
  if (isConnectableService(connect)) {
    if (!unconnected.includes(connect)) {
      return row("connected");
    }
    return row(isPromptedService(connect) ? "connect" : "optional");
  }
  if (isConnectionId(connect) && accounts) {
    const status = accounts.find((candidate) => candidate.id === connect);
    if (!status) {
      return row("unavailable");
    }
    if (status.connected) {
      return row("connected");
    }
    return status.available ? row("connect") : row("unavailable", status.reason);
  }
  return row("known");
}

/**
 * The header's services, each once: the ones the page is missing first, then the rest in the
 * order given. Those Graffiti can't use here, and quiet ones, are left out, so the header never
 * mentions them.
 */
export function serviceRows(
  ids: ReadonlyArray<ServiceId>,
  unconnected: ReadonlyArray<string>,
  unavailable: ReadonlyArray<string>,
  accounts: ReadonlyArray<AccountStatus> | null,
): Array<ServiceRow> {
  return [...new Set(ids)]
    .flatMap((id) => {
      const row = serviceState(id, unconnected, unavailable, accounts);
      const quiet = isConnectableService(row.connect) && !isPromptedService(row.connect);
      return row.state === "unavailable" || quiet ? [] : [row];
    })
    .sort((a, b) => RANK[a.state] - RANK[b.state]);
}
