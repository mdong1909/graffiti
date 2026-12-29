import { aliasesAfterRename } from "@graffiti/shared/tags/administration.ts";
import { pickTagColor } from "@graffiti/shared/tags/colors.ts";
import type { Category, CategoryDraft } from "@graffiti/ui/files/CategoryDialog";

export const ESTATE_CATEGORIES: ReadonlyArray<Category> = [
  {
    id: "building-repairs",
    name: "Building repairs",
    description: "Small repairs to the building, such as leaks, doors and tiles",
    color: "violet",
  },
  {
    id: "cleaning",
    name: "Cleaning",
    description: "Contracts, quotations, invoices and reports for cleaning the estate",
    color: "cyan",
  },
  {
    id: "finance",
    name: "Finance",
    description: "Monthly financial statements, payment listings, budgets and audits",
    color: "green",
  },
  {
    id: "fire-safety",
    name: "Fire safety",
    description: "Fire alarms, extinguishers and fire safety",
    color: "pink",
  },
  {
    id: "insurance",
    name: "Insurance",
    description: "The estate’s insurance policies, certificates and claims",
    color: "blue",
  },
  {
    id: "landscaping",
    name: "Landscaping",
    description: "Gardening and landscaping",
    color: "lime",
  },
  {
    id: "lifts",
    name: "Lifts",
    description: "Lift maintenance and repair",
    color: "plum",
  },
  {
    id: "managing-agent",
    name: "Managing agent",
    description: "The managing agent's appointment, contract and fees",
    color: "indigo",
  },
  {
    id: "meeting",
    name: "Meeting",
    description: "The notice, agenda or minutes of a council meeting or general meeting",
    color: "yellow",
  },
  {
    id: "pest-control",
    name: "Pest control",
    description: "Contracts, quotations, invoices and reports for pest control",
    color: "teal",
  },
  {
    id: "plumbing-electrical",
    name: "Plumbing and electrical",
    description: "Pipes, pumps, wiring and lighting",
    color: "grape",
  },
  {
    id: "security",
    name: "Security",
    description: "Security guards and systems",
    color: "indigo",
  },
];

/** The tags with a new one, filled in from its name as the app does when the AI is off. */
export const addCategory = (categories: ReadonlyArray<Category>, name: string): Array<Category> =>
  [
    ...categories,
    {
      id: crypto.randomUUID(),
      name,
      description: `Documents about ${name}`,
      color: pickTagColor(categories.flatMap(({ color }) => color ?? [])),
    },
  ].toSorted((a, b) => a.name.localeCompare(b.name));

/** The tags with one changed as the app saves it, so a renamed starter tag keeps its old name as an alias. */
export const changeCategory = (
  categories: ReadonlyArray<Category>,
  id: string,
  draft: CategoryDraft,
): Array<Category> =>
  categories.map((tag) =>
    tag.id === id
      ? {
          id,
          ...draft,
          aliases: aliasesAfterRename(tag.name, {
            name: draft.name,
            aliases: draft.aliases ?? [],
          }),
        }
      : tag,
  );
