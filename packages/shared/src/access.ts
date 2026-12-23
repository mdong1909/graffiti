import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { listText } from "./format/format.js";

/**
 * The types and plain helpers behind `ManageAccess` and `ManageAccessModal`: who holds access to
 * one record, and how a row reads.
 */

/** A role you can give on the record, with a line on what it adds. */
export interface AccessRole {
  value: string;
  label: string;
  description: string;
}

/**
 * A person, a team, or a group (everyone, an app role) that can hold access. `line` is the
 * second line under the name: an email, a team's size. Lead with `mark` (an avatar, a team
 * mark), or `icon`, drawn as a round mark, for a group with no face.
 */
export interface AccessHolder {
  key: string;
  /** Their name as text: labels like "Remove Namey", and what the add field lists and matches. */
  name: string;
  /**
   * What a row of who has access draws instead of `name`, like the app's linked name with its
   * hover card. The add field's options still draw `name`, since an option can't hold a link.
   */
  title?: ReactNode | undefined;
  line: string;
  mark?: ReactNode | undefined;
  icon?: Icon | undefined;
}

/**
 * One row of who has access. A `grant` was given here and can be changed here; a `rule` comes
 * from the app's rules (the owner, everyone while it's listed) and an `inherited` one from
 * somewhere else (an app role, a parent record), so they show their role, why, and a tip on
 * where it changes, and nothing to edit.
 */
export type AccessRow = AccessHolder &
  (
    | { source: "grant"; role: string }
    | { source: "rule"; label: string; why: string; tip: string }
    | { source: "inherited"; label: string; from: string; tip: string }
  );

/** A change to the record's access, as the event log says it, newest first. */
export interface AccessChange {
  key: string;
  at: number;
  sentence: ReactNode;
}

/**
 * A kind of holder the app can add (`ManageAccess`'s `holderKinds`): people, teams, and
 * `invite`, anyone by email who matches no one yet, for an app whose people sign in on their own.
 */
export type AccessHolderKind = "person" | "team" | "invite";

/** The add field's placeholder, naming only the kinds the app can add: "Add people or teams". */
export function accessAddPlaceholder(kinds: ReadonlyArray<AccessHolderKind>): string {
  const groups = [kinds.includes("person") && "people", kinds.includes("team") && "teams"].filter(
    (group): group is string => Boolean(group),
  );
  return `Add ${groups.join(" or ")}${kinds.includes("invite") ? " by name or email" : ""}`;
}

/**
 * A person's holder key, `person:<email>`. Keying people this way lets the add field tell an
 * email that matches someone from one to invite.
 */
export function personHolderKey(email: string): string {
  return `person:${email.trim().toLowerCase()}`;
}

const INVITE_PREFIX = "invite:";

/** Loose on purpose: the app checks the address it's sent, this only says it looks like one. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Someone to invite by the email typed in the add field, or null when it isn't a full email or
 * it's someone already found, listed, or picked.
 */
export function accessInvite(
  query: string,
  taken: ReadonlyArray<{ key: string }>,
): AccessHolder | null {
  const email = query.trim().toLowerCase();
  if (!EMAIL.test(email)) {
    return null;
  }
  const keys = new Set(taken.map((holder) => holder.key));
  if (keys.has(personHolderKey(email)) || keys.has(INVITE_PREFIX + email)) {
    return null;
  }
  return { key: INVITE_PREFIX + email, name: email, line: "Gets access when they sign in" };
}

/** The email an invited holder was invited by, or null for anyone else. */
export function accessInvitedEmail(holder: AccessHolder): string | null {
  return holder.key.startsWith(INVITE_PREFIX) ? holder.key.slice(INVITE_PREFIX.length) : null;
}

/** The line under a row's name: why for a rule, where from for an inherited role, else `line`. */
export function accessRowSummary(row: AccessRow): string {
  switch (row.source) {
    case "rule":
      return row.why;
    case "inherited":
      return `Inherited from ${row.from}`;
    case "grant":
      return row.line;
  }
}

/** Who the add field offers: the candidates who aren't listed, being added, or picked already. */
export function addableHolders(
  candidates: ReadonlyArray<AccessHolder>,
  taken: ReadonlyArray<{ key: string }>,
): Array<AccessHolder> {
  const listed = new Set(taken.map((row) => row.key));
  return candidates.filter((candidate) => !listed.has(candidate.key));
}

/** A role's label, or the role itself when the record doesn't list it. */
export function accessRoleLabel(roles: ReadonlyArray<AccessRole>, role: string): string {
  return roles.find((each) => each.value === role)?.label ?? role;
}

/** A row given here, whose role can change. */
export type AccessGrantRow = Extract<AccessRow, { source: "grant" }>;

/**
 * Changes made in `ManageAccess` and not saved yet, which its `onSave` applies together or not
 * at all: who's added, each with a role, grants given a new role, and grants removed.
 */
export interface AccessDraft {
  added: ReadonlyArray<{ holder: AccessHolder; role: string }>;
  changed: ReadonlyArray<{ row: AccessGrantRow; role: string }>;
  removed: ReadonlyArray<AccessGrantRow>;
}

export const EMPTY_ACCESS_DRAFT: AccessDraft = { added: [], changed: [], removed: [] };

/** Whether the draft has nothing to save. */
export function accessDraftIsEmpty(draft: AccessDraft): boolean {
  return draft.added.length + draft.changed.length + draft.removed.length === 0;
}

/** Stages adding each holder with the role, after anyone added already. */
export function stageAccessAdd(
  draft: AccessDraft,
  holders: ReadonlyArray<AccessHolder>,
  role: string,
): AccessDraft {
  return { ...draft, added: [...draft.added, ...holders.map((holder) => ({ holder, role }))] };
}

/**
 * Stages a new role for someone being added or a grant. Picking a grant's own role again
 * drops its change.
 */
export function stageAccessRole(
  draft: AccessDraft,
  target: AccessGrantRow | AccessHolder,
  role: string,
): AccessDraft {
  if (draft.added.some((each) => each.holder.key === target.key)) {
    return {
      ...draft,
      added: draft.added.map((each) => (each.holder.key === target.key ? { ...each, role } : each)),
    };
  }
  if (!("source" in target)) {
    return draft;
  }
  const others = draft.changed.filter((each) => each.row.key !== target.key);
  return { ...draft, changed: role === target.role ? others : [...others, { row: target, role }] };
}

/** Stages removing a grant, dropping any new role it had. */
export function stageAccessRemove(draft: AccessDraft, row: AccessGrantRow): AccessDraft {
  return {
    ...draft,
    changed: draft.changed.filter((each) => each.row.key !== row.key),
    removed: [...draft.removed.filter((each) => each.key !== row.key), row],
  };
}

/** Undoes whatever is staged for the holder `key` names. */
export function undoStagedAccess(draft: AccessDraft, key: string): AccessDraft {
  return {
    added: draft.added.filter((each) => each.holder.key !== key),
    changed: draft.changed.filter((each) => each.row.key !== key),
    removed: draft.removed.filter((each) => each.key !== key),
  };
}

/** The footer's primary action: Share when the draft only adds people, Save otherwise. */
export function accessDraftAction(draft: AccessDraft): "Share" | "Save" {
  return draft.changed.length + draft.removed.length === 0 ? "Share" : "Save";
}

/** How the footer names a holder: a person by their first name, anyone else in full. */
function shortName(holder: AccessHolder): string {
  return holder.key.startsWith("person:")
    ? (holder.name.split(" ")[0] ?? holder.name)
    : holder.name;
}

/** "a maintainer", "an owner", or "maintainers" for more than one. */
function asRole(roles: ReadonlyArray<AccessRole>, role: string, count: number): string {
  const label = accessRoleLabel(roles, role).toLowerCase();
  if (count > 1) {
    return `${label}s`;
  }
  return `${/^[aeiou]/.test(label) ? "an" : "a"} ${label}`;
}

/** Names grouped by the role each gets, in the order the roles first appear. */
function byRole(
  entries: ReadonlyArray<{ holder: AccessHolder; role: string }>,
  roles: ReadonlyArray<AccessRole>,
  joiner: string,
): Array<string> {
  const groups = new Map<string, Array<string>>();
  for (const { holder, role } of entries) {
    groups.set(role, [...(groups.get(role) ?? []), shortName(holder)]);
  }
  return [...groups].map(([role, names]) => {
    const who = listText(names);
    return roles.length < 2 ? who : `${who}${joiner}${asRole(roles, role, names.length)}`;
  });
}

/**
 * What saving the draft does, for the footer's note: "Adds Riley and Maya as maintainers,
 * removes Sam." Null when there's nothing to save. With one role to give it leaves roles out.
 */
export function accessDraftSummary(
  draft: AccessDraft,
  roles: ReadonlyArray<AccessRole>,
): string | null {
  const added = byRole(draft.added, roles, " as ");
  const changed = byRole(
    draft.changed.map(({ row, role }) => ({ holder: row, role })),
    roles,
    " ",
  );
  const clauses = [
    added.length > 0 && `adds ${listText(added)}`,
    changed.length > 0 && `makes ${listText(changed)}`,
    draft.removed.length > 0 && `removes ${listText(draft.removed.map(shortName))}`,
  ].filter((clause): clause is string => Boolean(clause));
  if (clauses.length === 0) {
    return null;
  }
  const sentence = clauses.join(", ");
  return `${sentence[0]?.toUpperCase()}${sentence.slice(1)}.`;
}
