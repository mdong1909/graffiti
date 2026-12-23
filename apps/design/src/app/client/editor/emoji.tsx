// @ts-nocheck -- it reads records, and there is no server to type them yet

import { fateActionWorked } from "@graffiti/client/fate/useFateAction.ts";
import type { IslandPicker, PickerItem } from "@graffiti/client/markdown/islandPicker.ts";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import type { ReactNode } from "react";
import type { useFateClient } from "react-fate";

import type { EmojiSummary } from "../../records.ts";
import type { ServiceId } from "../../shared/services/index.generated.ts";
import { EmojiImage } from "../../tools/emoji/EmojiImage.tsx";
import { EmojiCatalogView, EmojiUsesView, emojiCatalogRequest } from "../../tools/emoji/views.ts";
import { EMOJI_SHORTCODES, MARK_ICONS } from "../emoji/emojiData.ts";
import { PickedIcon } from "../icons/PickedIcon.tsx";
import { rankShortcodes } from "./emojiRanking.ts";
import type { ShortcodeCandidate } from "./emojiRanking.ts";

type Fate = ReturnType<typeof useFateClient>;

/** How many rows the menu offers at once. */
const LIMIT = 8;

/** What the menu needs to know about where it is, to offer the marks the picker offers. */
export interface ShortcodePickerContext {
  /** Services that aren't available here, left out of the icons. */
  unavailable: ReadonlyArray<ServiceId>;
}

type Candidate =
  | { kind: "company"; entry: EmojiSummary }
  | { kind: "emoji"; emoji: string }
  | { kind: "icon"; code: string; label: string };

function glyph(children: ReactNode) {
  return (
    <span
      style={{
        display: "grid",
        placeItems: "center",
        width: 28,
        height: 28,
        flex: "none",
        fontSize: 20,
        lineHeight: 1,
      }}
    >
      {children}
    </span>
  );
}

/** A company emoji as a row of the menu, and the `:emoji` island it becomes. */
function companyItem(entry: EmojiSummary): PickerItem {
  return {
    key: entry.id,
    label: `:${entry.name}:`,
    title: nameLabel(entry.name),
    code: `:${entry.name}:`,
    icon: glyph(<EmojiImage emoji={entry} size={22} alt="" />),
    island: "emoji",
    attrs: entry.stillSrc
      ? { name: entry.name, src: entry.src, still: entry.stillSrc }
      : { name: entry.name, src: entry.src },
  };
}

/** An emoji as a row of the menu, by the name it was found by, inserted as the emoji itself. */
function emojiItem(emoji: string, name: string): PickerItem {
  return {
    key: `emoji:${emoji}`,
    label: `:${name}:`,
    title: nameLabel(name),
    code: `:${name}:`,
    icon: glyph(emoji),
    text: emoji,
  };
}

/** A shortcode's name as a row's title: `thumbs_up` reads "Thumbs up". */
function nameLabel(name: string): string {
  const words = name.replaceAll(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** An icon as a row of the menu, inserted as its code, which `<Markdown>` draws. */
function iconItem(code: string, label: string): PickerItem {
  return {
    key: `icon:${code}`,
    label: `:${code}:`,
    title: label,
    code: `:${code}:`,
    icon: glyph(<PickedIcon code={code} size={22} />),
    text: `:${code}:`,
  };
}

function rowOf(candidate: Candidate, name: string): PickerItem {
  switch (candidate.kind) {
    case "company":
      return companyItem(candidate.entry);
    case "emoji":
      return emojiItem(candidate.emoji, name);
    case "icon":
      return iconItem(candidate.code, candidate.label);
  }
}

/**
 * `:` in Graffiti's editor: company emoji, emoji by GitHub's and Slack's names, and icons by their
 * codes, ranked together as search ranks results. A company emoji goes in as the `:emoji` island
 * `<Markdown>` draws, an emoji as itself (`:fire:` as 🔥), and an icon as its code
 * (`:brand-jira:`). Typing a whole emoji name, closing colon and all, puts the emoji in too.
 *
 * It ranks lists the browser keeps: the company emoji catalog fate already holds, and the
 * emoji names and icon codes loaded once a page on the first search, so it answers as you type
 * with no request per letter. Picking a company emoji counts towards its uses as the picker's
 * picks do. It opens after two letters, since `:` alone is often just punctuation.
 */
export function shortcodePicker(fate: Fate, context: ShortcodePickerContext): IslandPicker {
  const companyEmoji = async (): Promise<ReadonlyArray<EmojiSummary>> => {
    const { emojiCatalog } = await fate.request(emojiCatalogRequest);
    return emojiCatalog ? (await fate.readView(EmojiCatalogView, emojiCatalog)).data.entries : [];
  };
  // Emoji names and icons, built once everything they're read from has loaded.
  let built: ReadonlyArray<ReadonlyArray<ShortcodeCandidate<Candidate>>> | null = null;
  const emojiAndIcons = async () => {
    if (built) {
      return built;
    }
    const [shortcodes, marks] = await Promise.all([
      EMOJI_SHORTCODES.load().catch(nothing),
      MARK_ICONS.load().catch(nothing),
    ]);
    const emoji = [...(shortcodes?.byEmoji.values() ?? [])].map((names) => ({
      item: {
        kind: "emoji",
        emoji: shortcodes?.byName.get(names[0] ?? "") ?? "",
      } as const,
      names,
    }));
    const icons: Array<ShortcodeCandidate<Candidate>> = [];
    if (marks) {
      const { brand } = marks.PICKABLE_MARKS;
      const shown = [
        ...brand.filter((mark) => !context.unavailable.some((id) => id === mark.name)),
      ];
      for (const mark of shown) {
        const code = `${mark.set}-${mark.name}`;
        icons.push({
          item: { kind: "icon", code, label: mark.label },
          names: [code, mark.name, mark.label.toLowerCase()],
        });
      }
    }
    const kinds = [emoji, icons];
    if (shortcodes && marks) {
      built = kinds;
    }
    return kinds;
  };
  const candidates = async () => {
    const [entries, rest] = await Promise.all([companyEmoji(), emojiAndIcons()]);
    const company = entries
      .filter((entry) => !entry.hidden)
      .toSorted((a, b) => b.uses - a.uses)
      .map((entry) => ({
        item: { kind: "company", entry } as const,
        names: [entry.name, ...entry.aliases],
      }));
    return [company, ...rest];
  };
  return {
    char: ":",
    label: "Emoji and icons",
    island: "emoji",
    prompt: "Type an emoji’s or icon’s name",
    empty: "No emoji or icons match",
    minQueryLength: 2,
    showAfter: 2,
    search: async (query) =>
      rankShortcodes(await candidates(), query, LIMIT).map(({ item, name }) => rowOf(item, name)),
    complete: (name) => {
      const shortcodes = EMOJI_SHORTCODES.peek();
      const emoji = shortcodes?.byName.get(name);
      return shortcodes && emoji ? emojiItem(emoji, name) : null;
    },
    onPick: (item) => {
      if (item.island !== "emoji") {
        return;
      }
      // The use counts for nothing the writer waits on, so a failure is dropped.
      void fateActionWorked(fate.actions.emoji.used.with(EmojiUsesView), {
        input: { id: item.key, kind: "pick" },
      });
    },
  };
}

function nothing(): null {
  return null;
}
