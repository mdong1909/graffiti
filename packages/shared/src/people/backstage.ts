/**
 * Backstage catalog references and a team's channels, for the server and the browser alike.
 * Plain functions only.
 */

export interface CatalogRef {
  kind: string;
  namespace: string;
  name: string;
}

/** `component:default/release-manager`, `api:release-manager-api-v2`, any case. `null` when it isn't one. */
export function parseCatalogRef(ref: string): CatalogRef | null {
  const [, kind, namespace = "default", name] =
    /^([a-z]+):(?:([a-z0-9._-]+)\/)?([a-z0-9._-]+)$/i.exec(ref.trim()) ?? [];
  if (!kind || !name) {
    return null;
  }
  return { kind: kind.toLowerCase(), namespace: namespace.toLowerCase(), name: name.toLowerCase() };
}

/** The canonical, lower-case `kind:namespace/name`, which fate uses as the entity's id. */
export function formatCatalogRef({ kind, namespace, name }: CatalogRef): string {
  return `${kind}:${namespace}/${name}`.toLowerCase();
}

/** Where to reach a team, from its Backstage annotations. */
export type TeamChannels = {
  /** Its own PagerDuty service, for who's on call for the team itself. */
  pagerDutyServiceId: string | null;
  /** Its front door: the page that says how to work with it, often a wiki page. */
  frontDoorUrl: string | null;
  /** Its Google Chat space for escalations. */
  escalationsChatUrl: string | null;
};

/**
 * A team's PagerDuty service, front door, and escalations space, from `pagerduty.com/service-id`,
 * `cloudflare.com/team-frontdoor`, and `cloudflare.com/google-chat-escalations-space-id`. Blank
 * values (60 groups have an empty front door) and front doors that aren't web links read as
 * none.
 */
export function teamChannels(annotations: Readonly<Record<string, string>>): TeamChannels {
  const value = (key: string) => annotations[key]?.trim() || null;
  const frontDoor = value("cloudflare.com/team-frontdoor");
  const space = value("cloudflare.com/google-chat-escalations-space-id");
  return {
    pagerDutyServiceId: value("pagerduty.com/service-id"),
    frontDoorUrl: frontDoor && /^https?:\/\//i.test(frontDoor) ? frontDoor : null,
    escalationsChatUrl: space ? `https://chat.google.com/room/${encodeURIComponent(space)}` : null,
  };
}
