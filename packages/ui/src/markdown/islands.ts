import type { DirectiveData } from "@graffiti/shared/markdown/markdownDirectives.ts";
import {
  LENGTH_ATTRIBUTE,
  markReferenceLengths,
} from "@graffiti/shared/markdown/referenceLengths.ts";
import type { ReferenceLength } from "@graffiti/shared/markdown/referenceLengths.ts";
import type { IslandData, ReactiveIslands } from "@pierre/words/react";
import { createElement } from "react";
import type { ReactElement } from "react";

/**
 * Islands: inline components that Markdown names as directives, `:name[label]{key="value"}`.
 * Each is defined once with `defineIsland`. `<Markdown>` draws it through Words
 * (`wordsIslands`), and the editor draws it as a TipTap node (`islandNode` in
 * `islandNode.tsx`), with the same component and the same props, so a mention looks the same
 * on both sides. This module imports nothing from the editor, so display never loads TipTap.
 *
 * A reference with a `card` draws as a card where it stands alone on its line
 * (`referenceCards.ts`), in `<Markdown>` and in the editor alike.
 */
import { ReferenceLengthProvider } from "../ReferenceLengthProvider.tsx";
import {
  CARDS_ISLAND,
  cardsInData,
  keptInline,
  markReferenceCards,
  VIEW_ATTRIBUTE,
} from "./referenceCards.ts";
import { ReferenceCards } from "./ReferenceCards.tsx";

// A directive's label and attributes as Words and the editor hand them over: written by
// whoever wrote the Markdown, so they have no fixed shape until an island's `props` checks them.
// oxlint-disable-next-line quality/no-unsafe-dictionary-type
export type IslandAttributes = Readonly<Record<string, unknown>>;

export interface IslandDefinition<Props> {
  /** The directive's name: `person` for `:person[…]{…}`. */
  name: string;
  /**
   * The directive's attributes, in the order the app writes them. The editor writes them back
   * in this order, so a directive it didn't change comes back byte for byte.
   */
  attributes: ReadonlyArray<string>;
  /**
   * The component's props from the directive's `label` and attributes, or null when they don't
   * fit. Words then leaves the directive as written, and the editor shows the label.
   */
  props: (data: IslandAttributes) => Props | null;
  render: (props: Props) => ReactElement | null;
  /**
   * For a reference, which thing it names (a username, a pull request's `owner/name#12`), the
   * same for every mention of it, so later mentions draw compact. Leave it out for islands
   * that aren't references, like emoji.
   */
  key?: ((props: Props) => string) | undefined;
  /** What kind of thing it names, for the editor's reference toolbar ("Person", "Wiki page"). */
  kind?: ((props: Props) => string) | undefined;
  /**
   * The reference as a card, for where it stands alone on its line, and where it goes, for the
   * card's menu. Leave it out to keep the island inline everywhere. An island with a card also
   * takes `view="link"`, which keeps it inline.
   */
  card?:
    | {
        render: (props: Props) => ReactElement | null;
        href: (props: Props) => string;
      }
    | undefined;
}

export interface Island {
  name: string;
  attributes: ReadonlyArray<string>;
  /** The island drawn from a directive's label and attributes, or null when they don't fit. */
  draw: (data: IslandAttributes) => ReactElement | null;
  /** It names a reference, so repeat mentions of the same one draw compact. */
  reference: boolean;
  /** Which reference a directive names, or null when it isn't one or doesn't fit. */
  key: (data: IslandAttributes) => string | null;
  /** What kind of thing it names, for the editor's toolbar; null when unsaid or it doesn't fit. */
  kind: (data: IslandAttributes) => string | null;
  /** The island as a card, or null when it has none or the directive doesn't fit. */
  drawCard: (data: IslandAttributes) => ReactElement | null;
  /** Whether a directive can draw as a card: it fits, and its author didn't keep it inline. */
  canCard: (data: IslandAttributes) => boolean;
  /** Where the reference goes, for its card's menu; null without a card. */
  href: (data: IslandAttributes) => string | null;
}

/** An island, with its props checked between `props` and `render`. */
export function defineIsland<Props>(definition: IslandDefinition<Props>): Island {
  const { card } = definition;
  return {
    name: definition.name,
    attributes: card ? [...definition.attributes, VIEW_ATTRIBUTE] : definition.attributes,
    draw: (data) => {
      const props = definition.props(data);
      return props === null ? null : definition.render(props);
    },
    reference: definition.key !== undefined,
    key: (data) => {
      const props = definition.props(data);
      return props === null || !definition.key
        ? null
        : `${definition.name}:${definition.key(props)}`;
    },
    kind: (data) => {
      const props = definition.kind ? definition.props(data) : null;
      return props === null || !definition.kind ? null : definition.kind(props);
    },
    drawCard: (data) => {
      const props = card ? definition.props(data) : null;
      return props === null || !card ? null : card.render(props);
    },
    canCard: (data) => card !== undefined && !keptInline(data) && definition.props(data) !== null,
    href: (data) => {
      const props = card ? definition.props(data) : null;
      return props === null || !card ? null : card.href(props);
    },
  };
}

/** What the converter needs of an island: its name and attributes, not its component. */
export type IslandSpec = Pick<Island, "name" | "attributes">;

/**
 * Words' islands for these definitions, all inline. Keep the array stable (a module constant)
 * and call this once per array, since Words compares islands by identity.
 */
export function wordsIslands(islands: ReadonlyArray<Island>): ReactiveIslands {
  return {
    ...Object.fromEntries(
      islands.map((island) => [
        island.name,
        { inline: true, render: (data: IslandData) => drawAtLength(island, data) },
      ]),
    ),
    [CARDS_ISLAND]: {
      render: (data: IslandData) => {
        const cards = cardsInData(data);
        return cards ? createElement(ReferenceCards, { islands, cards }) : null;
      },
    },
  };
}

/**
 * The island, compact when `<Markdown>` marked it so (`markReferenceLengths`): a repeat mention,
 * or one in a heading or table cell.
 */
export function drawAtLength(island: Island, data: IslandAttributes): ReactElement | null {
  const drawn = island.draw(data);
  return drawn && data[LENGTH_ATTRIBUTE] === "compact"
    ? createElement(ReferenceLengthProvider, { length: "compact" }, drawn)
    : drawn;
}

/**
 * `markdown` with each reference that should draw compact marked for its island: repeat
 * mentions, and mentions in headings and table cells (`markReferenceLengths`). A compact surface
 * marks none, since its `ReferenceLengthProvider` makes them all compact.
 */
export function markIslandLengths(
  markdown: string,
  islands: ReadonlyArray<Island>,
  surface: ReferenceLength,
): string {
  const byName = new Map(islands.map((island) => [island.name, island]));
  return markReferenceLengths(
    markdown,
    ({ name, label, attributes }) => byName.get(name)?.key({ ...attributes, label }) ?? null,
    surface,
  );
}

/**
 * `markdown` with each paragraph of references standing alone turned into a row of cards
 * (`markReferenceCards`), for the islands that have one.
 */
export function markIslandCards(markdown: string, islands: ReadonlyArray<Island>): string {
  const byName = new Map(islands.map((island) => [island.name, island]));
  return markReferenceCards(
    markdown,
    ({ name, label, attributes }: DirectiveData) =>
      byName.get(name)?.canCard({ ...attributes, label }) ?? false,
  );
}
