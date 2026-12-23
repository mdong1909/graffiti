import { firstName } from "@graffiti/shared/firstName.ts";
import { fbs } from "fbtee";

/** Someone `FewPeople` names. One without an id (an invited email) has no link or card. */
export interface NamedPerson {
  readonly name: string;
}

/** What to call someone among a few: their first name, or their email until anyone knows it. */
export function shortNameOf({ name }: NamedPerson): string {
  return name.includes("@") ? name : firstName(name);
}

/**
 * Who `people` are in as few words as say it, for a button, a tip, or a screen reader: "Hiroshi",
 * "Hiroshi and SamSample", "Hiroshi and 2 others". With a `group` (a team, a project) it comes first:
 * "Traffic Flow", "Traffic Flow and Hiroshi", "Traffic Flow and 2 people". Where faces fit, draw
 * `FewPeople` instead.
 */
export function fewPeopleText(people: ReadonlyArray<NamedPerson>, group?: string): string {
  const [first, second] = people;
  const lead = group ?? (first === undefined ? "" : shortNameOf(first));
  const rest = group === undefined ? people.length - 1 : people.length;
  const next = group === undefined ? second : first;
  if (rest <= 0 || next === undefined) {
    return lead;
  }
  if (rest === 1) {
    return fbs(
      [fbs.param("first", lead), " and ", fbs.param("second", shortNameOf(next))],
      "Two people, or a team and a person, named together, such as who something is shared with",
    );
  }
  return group === undefined
    ? fbs(
        [fbs.param("first", lead), " and ", fbs.param("count", rest), " others"],
        "Three people or more, the first by name, such as who something is shared with. count: how many others, always 2 or more",
      )
    : fbs(
        [fbs.param("group", group), " and ", fbs.param("count", rest), " people"],
        "A team or a project with people beside it, such as who something is shared with. count: how many people, always 2 or more",
      );
}
