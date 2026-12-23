import type { Request } from "@nkzw/fate";
import type {} from "void-fate/prefetch-context";
import type { VoidFateSnapshot } from "void-fate/react";
import type { PagePrefetchArgs } from "void/routes";

const CLIENT_ONLY = Symbol("clientOnly");

/** A request the server render leaves to the browser; see `clientOnly`. */
export type ClientOnlyRequest<R extends Request = Request> = { readonly [CLIENT_ONLY]: R };

/** A page's requests by name. `null` leaves one out for these params (an address that can't have it). */
export type PageRequestMap = Readonly<Record<string, Request | ClientOnlyRequest | null>>;

/** The requests a loader fetches: every one but the `clientOnly` ones, by the same names. */
export type ServerPageRequests<Requests extends PageRequestMap> = {
  [Name in keyof Requests as Requests[Name] extends ClientOnlyRequest ? never : Name]: Exclude<
    Requests[Name],
    ClientOnlyRequest
  >;
};

/** The fate client a loader's `prefetchPage` callback gets, as far as `load` needs it. */
export type PageFateClient = { request: (request: Request) => PromiseLike<object> };

/**
 * A request for a section behind `<Pending clientOnly>`: a link's prefetch starts it, so the
 * section has its data on the way before the page opens, but the server render doesn't wait
 * for it, as the section isn't drawn there.
 */
export function clientOnly<const R extends Request>(request: R): ClientOnlyRequest<R> {
  return { [CLIENT_ONLY]: request };
}

function isClientOnly(request: Request | ClientOnlyRequest): request is ClientOnlyRequest {
  return CLIENT_ONLY in request;
}

/**
 * One page's fate requests, written once for both ends of the page, so what a link prefetches
 * can't drift from what the server renders:
 *
 * - `load(fate, params, read?)` in the loader's `prefetchPage` callback. `read` gets the
 *   requests first, to fetch the one that decides the page (whether it's missing, its name for
 *   the title) alone, then every request but the `clientOnly` ones is fetched. One `read` already
 *   fetched comes from the cache.
 * - `prefetch(toParams)` as the page's `prefetch` export, starting every request. `toParams`
 *   turns the link's address into the page's params, or null when there's nothing to fetch.
 *
 * A request that depends on what another returned (a team's nearest teams once it owns nothing)
 * isn't in the list: `read` fetches it, and the page loads it once it knows. Work that doesn't
 * decide the page runs beside `load` in `Promise.all` instead of in `read`, so the rest don't
 * wait for it.
 */
export function definePageRequests<Params, const Requests extends PageRequestMap>(
  build: (params: Params) => Requests,
) {
  /** The requests for `params`, unwrapped, with the client-only ones left out unless `all`. */
  const requestsFor = (params: Params | undefined, { all }: { all: boolean }) =>
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `load` and `prefetch` take no params only when `Params` allows undefined
    Object.entries(build(params as Params)).flatMap(([name, request]): Array<[string, Request]> => {
      if (!request) {
        return [];
      }
      if (isClientOnly(request)) {
        return all ? [[name, request[CLIENT_ONLY]]] : [];
      }
      return [[name, request]];
    });
  return {
    build,
    async load<T = undefined>(
      fate: PageFateClient,
      ...[params, read]: undefined extends Params
        ? [params?: Params, read?: (requests: ServerPageRequests<Requests>) => Promise<T>]
        : [params: Params, read?: (requests: ServerPageRequests<Requests>) => Promise<T>]
    ): Promise<T> {
      const requests = requestsFor(params, { all: false });
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the entries `ServerPageRequests` names, by the same names
      const value = await read?.(Object.fromEntries(requests) as ServerPageRequests<Requests>);
      await Promise.all(requests.map(([, request]) => fate.request(request)));
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- undefined only without `read`, where `T` is undefined
      return value as T;
    },
    prefetch<Args = PagePrefetchArgs>(
      ...[toParams]: undefined extends Params
        ? [toParams?: (args: Args) => Params | null]
        : [toParams: (args: Args) => Params | null]
    ) {
      return async (args: Args & Pick<PagePrefetchArgs, "context" | "signal">): Promise<void> => {
        const params = toParams ? toParams(args) : undefined;
        if (params === null) {
          return;
        }
        await Promise.all(
          requestsFor(params, { all: true }).map(([, request]) =>
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- checked against the app's roots where the page builds it
            args.context.fate.request(args.signal, request as never),
          ),
        );
      };
    },
  };
}

/** What `definePageRequests` returns: a page's requests, for its loader and its `prefetch`. */
export type PageRequests<Params, Requests extends PageRequestMap> = ReturnType<
  typeof definePageRequests<Params, Requests>
>;

/**
 * A loader's props from what `prefetchPage` returned: the snapshot to render from on a full
 * page load, or nothing on a client navigation, which fetches in the browser.
 */
export function fatePageProps(
  prefetched: { snapshot: VoidFateSnapshot } | null,
): { status: "found"; fate: VoidFateSnapshot } | { status: "navigated"; fate: null } {
  return prefetched
    ? { status: "found", fate: prefetched.snapshot }
    : { status: "navigated", fate: null };
}
