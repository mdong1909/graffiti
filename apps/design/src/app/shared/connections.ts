import type { ConnectionEntry } from "./services/derive.ts";
import { CONNECTION_ENTRIES } from "./services/index.generated.ts";

/**
 * Accounts people connect through a provider's own sign-in (OAuth), as opposed to the Access
 * services in `access-services.ts`: the service definitions in `src/shared/services/` with
 * `reach.kind: "connection"`. A connection can give Graffiti an identity (who someone is there,
 * which a provider may show on their profile), a token (to read the provider as them), or both;
 * the provider's adapter in `src/server/connections/` decides.
 *
 * Plain data only: the browser, the Worker and Node (fate's codegen) all import it.
 */
export const CONNECTIONS = CONNECTION_ENTRIES;

export type ConnectionId = keyof typeof CONNECTIONS;

/** Accounts the homepage's connect panel asks for beside the Access services. */
export const HOME_CONNECTION_IDS: ReadonlyArray<ConnectionId> = Object.keys(CONNECTIONS).filter(
  (id): id is ConnectionId => isConnectionId(id) && homeDetail(id) !== undefined,
);

/**
 * Whether Graffiti asks people to connect `connection` where its data would show, like a
 * profile's calendar. It's the homepage's own check, so a connection is asked for everywhere or
 * nowhere: the MCP portal isn't while production can't reach it, and giving it a `homeDetail`
 * again turns on every prompt at once.
 */
export function asksToConnect(connection: ConnectionId): boolean {
  return HOME_CONNECTION_IDS.includes(connection);
}

/** What the homepage says stays empty until `connection` is connected, if it asks for it. */
export function homeDetail(connection: ConnectionId): string | undefined {
  const entry: ConnectionEntry = CONNECTIONS[connection];
  return entry.homeDetail;
}

/** Narrows untrusted input (route params, RPC arguments) to a registered connection. */
export function isConnectionId(value: unknown): value is ConnectionId {
  return typeof value === "string" && Object.hasOwn(CONNECTIONS, value);
}

/**
 * The query parameter a connect route adds to its `return` path when signing in didn't work,
 * e.g. `?connect-failed=mcp-portal`.
 */
export const CONNECT_FAILED_PARAM = "connect-failed";

/** A safe place to send someone after connecting: a path on Graffiti itself, never another origin. */
export function safeReturnPath(value: string | null | undefined): string {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
    ? value
    : "/";
}

/** `returnTo` with `?connect-failed=<connection>` added, for when signing in didn't work. */
export function failedReturnPath(returnTo: string, connection: ConnectionId): string {
  const url = new URL(safeReturnPath(returnTo), "http://graffiti.invalid");
  url.searchParams.set(CONNECT_FAILED_PARAM, connection);
  return `${url.pathname}${url.search}${url.hash}`;
}
