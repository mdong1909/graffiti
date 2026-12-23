import { z } from "zod";

import { clipText } from "./contract.ts";

/**
 * Graffiti's reference cards as data: what a Graffiti call returns beside its answer, so another
 * app draws a person, a team, a service, a wiki page, a ticket or a merge request as Graffiti
 * does, from what the call read and nothing else. Both sides import these shapes, so a card is
 * never described twice: Graffiti writes them, and an app checks them with `parseGraffitiCards`
 * before drawing them with `GraffitiCard` (`@graffiti/ui/connect/GraffitiCard`).
 *
 * Every card has a `title`, an `id` (the thing's own: a username, a slug, `VITE-4821`), a
 * `state`, a `summary`, a few `facts`, and a `url`. A card is a snapshot: `readAt` says when it
 * was read, and nothing ever refreshes it.
 */

/** How long each string in a card may be, and how many facts it may hold. */
export const GRAFFITI_CARD_LIMITS = {
  id: 200,
  title: 300,
  summary: 1000,
  fact: 120,
  facts: 6,
  label: 120,
  url: 2048,
  /** Cards of one kind in a `cards` map. */
  perKind: 500,
} as const;

/** The kinds of card, each the key of its cards in a `GraffitiCards` map. */
export const GRAFFITI_CARD_KINDS = [
  "person",
  "team",
  "service",
  "wiki",
  "ticket",
  "mergeRequest",
] as const;

export type GraffitiCardKind = (typeof GRAFFITI_CARD_KINDS)[number];

/**
 * Whether `url` is one a card may link to: a path on Graffiti (`/~ana`), or an `https://` page.
 * Never `javascript:`, `data:` or a protocol-relative `//host`, since a card's links come from
 * another app's answer.
 */
export function isGraffitiCardUrl(url: string): boolean {
  if (url.startsWith("/")) {
    return !url.startsWith("//") && !url.startsWith("/\\");
  }
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

const id = z.string().min(1).max(GRAFFITI_CARD_LIMITS.id);

/** Display text, clipped to `max` rather than refused. */
const shown = (max: number) =>
  z.preprocess(
    (value) => (typeof value === "string" ? clipText(value, max) : value),
    z.string().max(max),
  );

const url = z.string().max(GRAFFITI_CARD_LIMITS.url).refine(isGraffitiCardUrl, "Not a card link");

/** A photo or icon: an `https://` image, never a path another app would read as its own. */
const image = url.refine((value) => value.startsWith("https://"), "Not an https image");

/** Someone a card names (a team's lead, a ticket's assignee), with where their page is. */
export const graffitiCardPersonSchema = z.object({
  username: id,
  name: shown(GRAFFITI_CARD_LIMITS.label),
  photo: image.nullable(),
  url,
});

/** A team a card names (a person's team, a service's owner), with where its page is. */
export const graffitiCardTeamSchema = z.object({
  slug: id,
  name: shown(GRAFFITI_CARD_LIMITS.label),
  photo: image.nullable(),
  /** Its color (`#rrggbb`), which its mark is tinted with. */
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .nullable(),
  url,
});

/** How someone or a team relates to whoever read the card: "On your team". */
const relationship = z.object({
  kind: z.string().max(40),
  label: shown(GRAFFITI_CARD_LIMITS.label),
});

/** What every card has. */
const base = {
  id,
  title: shown(GRAFFITI_CARD_LIMITS.title),
  summary: shown(GRAFFITI_CARD_LIMITS.summary).nullable(),
  /** Short lines the card lists under a divider: "3 files changed", "by octocat". */
  facts: z.array(shown(GRAFFITI_CARD_LIMITS.fact)).max(GRAFFITI_CARD_LIMITS.facts),
  /**
   * Where it opens: its page in Graffiti (`https://graffiti…/~ana`, or `/~ana` inside Graffiti), or
   * the service's own page for a thing Graffiti has no page for (a GitHub pull request).
   */
  url,
  /** When it was read, in ms since the epoch. Left out of a card Graffiti draws live. */
  readAt: z.number().int().nonnegative().optional(),
};

/** A person: `title` is their name, `id` their username, `summary` their job title. */
export const graffitiPersonCardSchema = z.object({
  kind: z.literal("person"),
  ...base,
  state: z.enum(["on-leave"]).nullable(),
  photo: image.nullable(),
  pronouns: shown(40).nullable(),
  team: graffitiCardTeamSchema.nullable(),
  relationship: relationship.nullable(),
  /** Workday's time zone ("GMT-06:00 Central Time (Chicago)") or an IANA zone. */
  timeZone: shown(GRAFFITI_CARD_LIMITS.label).nullable(),
  /** Workday's location ("United States, Austin office"). */
  location: shown(GRAFFITI_CARD_LIMITS.label).nullable(),
});

/** A team: `title` is its name, `id` its slug, `summary` what it's about. */
export const graffitiTeamCardSchema = z.object({
  kind: z.literal("team"),
  ...base,
  state: z.null(),
  photo: image.nullable(),
  color: graffitiCardTeamSchema.shape.color,
  /** What kind of group it is: "Team", "Department". */
  kindLabel: shown(40).nullable(),
  memberCount: z.number().int().nonnegative(),
  childCount: z.number().int().nonnegative(),
  relationship: relationship.nullable(),
  parent: graffitiCardTeamSchema.nullable(),
  lead: z.object({ person: graffitiCardPersonSchema, role: shown(80) }).nullable(),
});

/** A service from the catalog: `id` is its name there, `state` its lifecycle ("production"). */
export const graffitiServiceCardSchema = z.object({
  kind: z.literal("service"),
  ...base,
  state: shown(40).nullable(),
  owner: graffitiCardTeamSchema.nullable(),
});

/** A wiki page: `id` is its reference (`pages/12/` for Confluence), `summary` an excerpt. */
export const graffitiWikiCardSchema = z.object({
  kind: z.literal("wiki"),
  ...base,
  state: z.null(),
  source: z.enum(["confluence", "techdocs"]),
  /** Its space or site: "Engineering". */
  space: shown(GRAFFITI_CARD_LIMITS.label).nullable(),
});

/**
 * A ticket: a Jira issue (`VITE-4821`) or a GitHub issue (`owner/name#12`). `state` is its
 * status as the service names it ("In progress"), and `done` whether that status closes it.
 */
export const graffitiTicketCardSchema = z.object({
  kind: z.literal("ticket"),
  ...base,
  state: shown(40).nullable(),
  done: z.boolean(),
  source: z.enum(["jira", "github"]),
  priority: shown(40).nullable(),
  assignee: graffitiCardPersonSchema.nullable(),
});

/** A GitLab merge request (`group/project!12`) or a GitHub pull request (`owner/name#12`). */
export const graffitiMergeRequestCardSchema = z.object({
  kind: z.literal("mergeRequest"),
  ...base,
  state: z.enum(["open", "draft", "merged", "closed"]),
  source: z.enum(["gitlab", "github"]),
});

/** One card, of any kind. */
export const graffitiReferenceCardSchema = z.discriminatedUnion("kind", [
  graffitiPersonCardSchema,
  graffitiTeamCardSchema,
  graffitiServiceCardSchema,
  graffitiWikiCardSchema,
  graffitiTicketCardSchema,
  graffitiMergeRequestCardSchema,
]);

export type GraffitiCardPerson = z.infer<typeof graffitiCardPersonSchema>;
export type GraffitiCardTeam = z.infer<typeof graffitiCardTeamSchema>;
export type GraffitiPersonCard = z.infer<typeof graffitiPersonCardSchema>;
export type GraffitiTeamCard = z.infer<typeof graffitiTeamCardSchema>;
export type GraffitiServiceCard = z.infer<typeof graffitiServiceCardSchema>;
export type GraffitiWikiCard = z.infer<typeof graffitiWikiCardSchema>;
export type GraffitiTicketCard = z.infer<typeof graffitiTicketCardSchema>;
export type GraffitiMergeRequestCard = z.infer<typeof graffitiMergeRequestCardSchema>;
export type GraffitiReferenceCard = z.infer<typeof graffitiReferenceCardSchema>;

/** A card of one kind. */
export type GraffitiCardOf<Kind extends GraffitiCardKind> = Extract<
  GraffitiReferenceCard,
  { kind: Kind }
>;

/**
 * Every reference in an answer, keyed by kind and then by the thing's id: `cards.ticket["VITE-4821"]`.
 * A reference with no card here draws as written.
 */
export type GraffitiCards = {
  readonly [Kind in GraffitiCardKind]?: Readonly<Record<string, GraffitiCardOf<Kind>>> | undefined;
};

/** A kind's cards, each `null` where it doesn't fit its shape, and none when they aren't a map. */
const keptCards = <Card extends z.ZodType>(card: Card) =>
  z.record(z.string(), card.nullable().catch(null)).optional().catch(undefined);

const cardsSchema = z.object({
  person: keptCards(graffitiPersonCardSchema),
  team: keptCards(graffitiTeamCardSchema),
  service: keptCards(graffitiServiceCardSchema),
  wiki: keptCards(graffitiWikiCardSchema),
  ticket: keptCards(graffitiTicketCardSchema),
  mergeRequest: keptCards(graffitiMergeRequestCardSchema),
});

/** The cards that fit, each under its own id, at most `perKind` of them. */
function fitting<Card extends { id: string }>(
  entries: Readonly<Record<string, Card | null>> | undefined,
): Readonly<Record<string, Card>> | undefined {
  const kept: Record<string, Card> = {};
  let count = 0;
  for (const [key, card] of Object.entries(entries ?? {})) {
    if (card?.id === key && count < GRAFFITI_CARD_LIMITS.perKind) {
      kept[key] = card;
      count++;
    }
  }
  return count > 0 ? kept : undefined;
}

/**
 * A `cards` map from another app's answer, checked card by card: a card that doesn't fit its
 * shape, or sits under a key that isn't its own id, is left out rather than failing the rest, so
 * one bad card never hides every other.
 */
export function parseGraffitiCards(value: unknown): GraffitiCards {
  const result = cardsSchema.safeParse(Array.isArray(value) ? null : value);
  const parsed = result.success ? result.data : {};
  return {
    person: fitting(parsed.person),
    team: fitting(parsed.team),
    service: fitting(parsed.service),
    wiki: fitting(parsed.wiki),
    ticket: fitting(parsed.ticket),
    mergeRequest: fitting(parsed.mergeRequest),
  };
}

/** The card for a thing, by kind and id, or null when the answer had none. */
export function graffitiCard<Kind extends GraffitiCardKind>(
  cards: GraffitiCards,
  kind: Kind,
  key: string,
): GraffitiCardOf<Kind> | null {
  const ofKind = cards[kind];
  return (ofKind && Object.hasOwn(ofKind, key) ? ofKind[key] : undefined) ?? null;
}

/**
 * The header an app sends on a Graffiti command, set to `1`, to get the cards its answer names:
 * `card`, the thing it's about, and `cards`, beside the answer's own fields.
 */
export const GRAFFITI_CARDS_HEADER = "Graffiti-Cards";

/** Graffiti's `cards` command (`/api/cli/cards`): references in some Markdown, with their cards. */
export const GRAFFITI_CARDS_COMMAND = "/api/cli/cards";

/** What Graffiti's `cards` command answers: the Markdown with its references linked, and their cards. */
export const graffitiCardsAnswerSchema = z.object({
  markdown: z.string(),
  cards: z.unknown().transform(parseGraffitiCards),
});

export type GraffitiCardsAnswer = z.infer<typeof graffitiCardsAnswerSchema>;
