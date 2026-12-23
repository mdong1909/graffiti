import { firstName } from "../firstName.ts";

/** Who has seen one thing, for `SeenBy`. */
export interface SeenByAnswer {
  /** Everyone but you who shares their status and whose mark has reached it, in `marks`' order. */
  ids: ReadonlyArray<string>;
  /** Whether every member but you has seen it. */
  everyone: boolean;
}

/**
 * Who has seen the thing at `at` from the subject's seen marks (`createSeenMarks().seenBy`):
 * everyone whose mark has reached it, never `you`, and nobody missing from `sharing`, the people
 * who share whether they're online (`sharesOnline` in `@graffiti/server/preferences`). With `members`,
 * `everyone` says whether all of them but you have; someone who doesn't share never counts as
 * having seen it, so "everyone" can't give away that they did. Leave out people the viewer may
 * not see before calling.
 */
export function seenBy(
  marks: ReadonlyArray<{ userId: string; seenAt: number }>,
  {
    at,
    you,
    sharing,
    members,
  }: { at: number; you: string; sharing: ReadonlySet<string>; members?: ReadonlyArray<string> },
): SeenByAnswer {
  const ids = marks.flatMap((mark) =>
    mark.userId !== you && mark.seenAt >= at && sharing.has(mark.userId) ? [mark.userId] : [],
  );
  const seen = new Set(ids);
  const others = members?.filter((id) => id !== you) ?? [];
  return { ids, everyone: others.length > 0 && others.every((id) => seen.has(id)) };
}

/** "Seen by Priya", "Seen by Priya and Tomás", "Seen by Priya, Tomás, and Mei". */
export function seenByLabel(people: ReadonlyArray<{ name: string }>): string {
  const firsts = people.map((person) => firstName(person.name));
  const last = firsts.at(-1) ?? "";
  const names =
    firsts.length <= 2 ? firsts.join(" and ") : `${firsts.slice(0, -1).join(", ")}, and ${last}`;
  return `Seen by ${names}`;
}
