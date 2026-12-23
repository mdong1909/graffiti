/**
 * Lists whose items name who added each, in their `addedBy` (`creditsItems` on a setting). The
 * server writes the names, so nobody can add an item as someone else.
 */

import { z } from "zod";

const CreditedItem = z.looseObject({ addedBy: z.string().nullable() });
const CreditedItems = z.array(CreditedItem);

function withoutCredit(item: z.infer<typeof CreditedItem>) {
  return { ...item, addedBy: null };
}

/** Whether a setting's value is a list that can name who added each item. */
export function holdsCredits(value: unknown): boolean {
  return CreditedItems.safeParse(value).success;
}

/**
 * `value` as `email` saves it over `before`: an item that was already there keeps who added it,
 * and a new or edited one is `email`'s, whatever name the browser sent.
 */
export function creditItems(value: unknown, before: unknown, email: string) {
  const known = CreditedItems.parse(before);
  return CreditedItems.parse(value).map((item) => {
    const same = JSON.stringify(withoutCredit(item));
    const kept = known.find((each) => JSON.stringify(withoutCredit(each)) === same);
    return { ...item, addedBy: kept?.addedBy ?? email };
  });
}

/** `value` with nobody named, for people who may read a rule but not which admin set it. */
export function withoutCredits(value: unknown) {
  return CreditedItems.parse(value).map(withoutCredit);
}

/** The emails `value` names, for the admin page to look up: none for an old value that doesn't fit. */
export function creditedEmails(value: unknown): Array<string> {
  const items = CreditedItems.safeParse(value).data ?? [];
  return items.flatMap(({ addedBy }) => (addedBy === null ? [] : [addedBy]));
}
