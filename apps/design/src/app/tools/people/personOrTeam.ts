/**
 * Whose page something names: a profile's person or a team page's team. Their conversations are
 * keyed the same way (`person:<username>`, `team:<slug>`), and CLI commands take either.
 */
import { permalinkHref } from "@graffiti/shared/permalinks.ts";

export type PersonOrTeam = { kind: "person"; username: string } | { kind: "team"; slug: string };

const USERNAME = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const SLUG = /^[a-z0-9][a-z0-9_-]{0,99}$/;

/** `person:<username>` or `team:<slug>`: a profile's or team page's conversation key. */
export function personOrTeamKey(owner: PersonOrTeam): string {
  return owner.kind === "person" ? `person:${owner.username}` : `team:${owner.slug}`;
}

/** Whose page `key` names, or `null` when it isn't `person:<username>` or `team:<slug>`. */
export function parsePersonOrTeamKey(key: string): PersonOrTeam | null {
  const colon = key.indexOf(":");
  const kind = key.slice(0, colon);
  const id = key.slice(colon + 1);
  if (kind === "person" && USERNAME.test(id)) {
    return { kind, username: id };
  }
  if (kind === "team" && SLUG.test(id)) {
    return { kind, slug: id };
  }
  return null;
}

/** A profile's or team page's path, opened at `hash` when given (`/~jdoe#wall`). */
export function personOrTeamHref(owner: PersonOrTeam, hash?: string): string {
  const path =
    owner.kind === "person"
      ? `/~${encodeURIComponent(owner.username)}`
      : `/+${encodeURIComponent(owner.slug)}`;
  return hash ? permalinkHref(hash, path) : path;
}

/**
 * Whose page a CLI argument names: a username (`jdoe`, `~jdoe`, `jdoe@example.com`), a team
 * (`+workers`), a key (`person:jdoe`, `team:workers`), or a pasted link to the profile or team
 * page in Graffiti or to the team in Backstage. A bare word is a username, as it is for
 * `cfi graffiti person`. Null when it's none of these.
 */
export function parsePersonOrTeam(input: string): PersonOrTeam | null {
  const value = input.trim().toLowerCase();
  if (/^https?:\/\//.test(value) || value.startsWith("/")) {
    return fromPath(value);
  }
  if (value.startsWith("person:") || value.startsWith("team:")) {
    return parsePersonOrTeamKey(value);
  }
  if (value.startsWith("+")) {
    return parsePersonOrTeamKey(`team:${value.slice(1)}`);
  }
  const username = value.replace(/^~/, "").replace(/@cloudflare\.com$/, "");
  return parsePersonOrTeamKey(`person:${username}`);
}

/** A profile or team page's path (`/~jdoe`, `/+workers#wall`), or a Backstage group's. */
function fromPath(value: string): PersonOrTeam | null {
  let path: string;
  try {
    path = decodeURIComponent(new URL(value, "https://graffiti.invalid").pathname);
  } catch {
    return null;
  }
  const page = /^\/([~+])([^/]+)\/?$/.exec(path);
  if (page) {
    const [, sigil, key] = page;
    return parsePersonOrTeamKey(`${sigil === "~" ? "person" : "team"}:${key}`);
  }
  const group = /^\/catalog\/[^/]+\/group\/([^/]+)\/?$/.exec(path);
  return group ? parsePersonOrTeamKey(`team:${group[1]}`) : null;
}
