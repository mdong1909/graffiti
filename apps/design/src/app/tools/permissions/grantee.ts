import type { AccessDraft } from "@graffiti/shared/access.ts";
import { fbs } from "fbtee";

/** Who a write is for: a person by email or a team by slug. */
export type Grantee = { kind: "person" | "team"; id: string };

/** A holder's key as the writes take it: `person:<email>` or `team:<slug>`. */
export function granteeOfKey(key: string): Grantee | null {
  const [kind, ...rest] = key.split(":");
  const id = rest.join(":");
  return (kind === "person" || kind === "team") && id ? { kind, id } : null;
}

/**
 * Manage access's staged changes as the writes take them, each a role or null to take it away,
 * or null when one of them isn't a person or a team.
 */
export function granteeChanges(
  draft: AccessDraft,
): Array<{ grantee: Grantee; role: string | null }> | null {
  const changes = [
    ...draft.added.map(({ holder, role }) => ({ key: holder.key, role })),
    ...draft.changed.map(({ row, role }) => ({ key: row.key, role })),
    ...draft.removed.map((row) => ({ key: row.key, role: null })),
  ];
  const resolved = changes.map(({ key, role }) => {
    const grantee = granteeOfKey(key);
    return grantee && { grantee, role };
  });
  return resolved.every((each) => each !== null) ? resolved : null;
}

/** What Save says when a staged change isn't someone Graffiti can grant to. */
export const UNKNOWN_GRANTEE = () =>
  fbs(
    "Couldn’t tell who one of them is. Try again.",
    "Error when saving access: someone added to an access list couldn't be identified",
  );
