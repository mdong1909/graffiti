import type { Href } from "void/routes";

// Path helpers in `@graffiti/shared` return plain strings, so the route checker cannot see which page a
// computed path points at. Static paths and ones with params should use `routeUrl()` instead.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the point of this helper is to vouch for a computed path
export const toHref = (path: string) => path as Href;

/** Every address is under home's, so only home itself is it. */
export const getActiveMatch = (href: string) => (href === "/" ? "exact" : "prefix");
