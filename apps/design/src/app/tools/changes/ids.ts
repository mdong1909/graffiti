/**
 * Which deploys a list holds, as its fate id: every team's (`all`), a catalog entity's
 * (`service:component:default/pingora-origin`), a team's (`team:cache`), one Release
 * Manager service's (`release:pingora-origin`), for services Backstage doesn't list, or one
 * person's (`person:ada`), by their username.
 */
export type DeployScope =
  | { kind: "all" }
  | { kind: "service"; ref: string }
  | { kind: "team"; slug: string }
  | { kind: "release"; service: string }
  | { kind: "person"; username: string };

export const ALL_DEPLOYS_ID = "all";

export function deployListId(scope: DeployScope): string {
  switch (scope.kind) {
    case "all":
      return ALL_DEPLOYS_ID;
    case "service":
      return `service:${scope.ref.toLowerCase()}`;
    case "team":
      return `team:${scope.slug.toLowerCase()}`;
    case "release":
      return `release:${scope.service}`;
    case "person":
      return `person:${scope.username.toLowerCase()}`;
  }
}

/** The longest Release Manager service name or catalog ref an id may carry. */
const MAX_NAME = 200;

const NAME = /^[\w.:/@-]+$/u;

/** A Cloudflare username, as the Changelog's actors and Graffiti's profile addresses write it. */
const USERNAME = /^[a-z0-9][a-z0-9._-]*$/u;

/** The scope an id names; null for anything else, so a made-up id reads nothing. */
export function parseDeployListId(id: string): DeployScope | null {
  if (id === ALL_DEPLOYS_ID) {
    return { kind: "all" };
  }
  const colon = id.indexOf(":");
  const kind = id.slice(0, colon);
  const rest = id.slice(colon + 1);
  if (colon < 0 || !rest || rest.length > MAX_NAME || !NAME.test(rest)) {
    return null;
  }
  switch (kind) {
    case "service":
      return /^[a-z]+:[a-z0-9._-]+\/[a-z0-9._-]+$/u.test(rest) ? { kind, ref: rest } : null;
    case "team":
      return /^[a-z0-9._-]+$/u.test(rest) ? { kind, slug: rest } : null;
    case "release":
      return { kind, service: rest };
    case "person":
      return USERNAME.test(rest) ? { kind, username: rest } : null;
    default:
      return null;
  }
}
