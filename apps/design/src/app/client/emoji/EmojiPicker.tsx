// @ts-nocheck -- it reads records, and there is no server to type them yet

import { useBackgroundFateAction } from "@graffiti/client/fate/useFateAction.ts";
import { TOOL_COLORS, tintText } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { LongList } from "@graffiti/ui/LongList";
import type { LongListHandle } from "@graffiti/ui/LongList";
import { useRowPlace } from "@graffiti/ui/rowPlace";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { Group, Loader, Text, Tooltip, UnstyledButton } from "@mantine/core";
import { useLocalStorage } from "@mantine/hooks";
import {
  AirplaneIcon,
  BuildingsIcon,
  ClockCounterClockwiseIcon,
  FlagIcon,
  HamburgerIcon,
  HandWavingIcon,
  HeartIcon,
  LightbulbIcon,
  MagnifyingGlassIcon,
  PawPrintIcon,
  PlugsConnectedIcon,
  SmileyIcon,
  SoccerBallIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { Suspense, useCallback, useDeferredValue, useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, ReactElement, ReactNode } from "react";
import { useFateClient, useLiveView, useRequest } from "react-fate";

import { EMOJI_GROUPS } from "../../shared/emoji-sections.ts";
import type { EmojiEntry, EmojiGroup } from "../../shared/emoji-sections.ts";
import { formatIconCode, parseIconCode } from "../../shared/icon-code.ts";
import { EmojiImage } from "../../tools/emoji/EmojiImage.tsx";
import { useGraffitiCompany } from "../company.ts";
import { iconLabel } from "../icons/iconLabel.ts";
import type { PickableMark } from "../icons/markIcons.ts";
import { PickedIcon } from "../icons/PickedIcon.tsx";
import { useUnavailableServices } from "../services/useUnavailableServices.ts";
import {
  EMOJI_SECTIONS,
  EMOJI_SHORTCODES,
  MARK_ICONS,
  emojiSectionSize,
  shortcodesOf,
  useLoadedResources,
} from "./emojiData.ts";
import type { EmojiShortcodes } from "./emojiData.ts";
import { searchSections } from "./pickerItems.ts";
import type { PickerItem, PickerSection } from "./pickerItems.ts";
import { cellRows, headerKey, layoutPicker, moveCell, sectionAt } from "./pickerLayout.ts";
import type { PickerCell, PickerRow } from "./pickerLayout.ts";
import { PickerRecentView } from "./pickerRecentView.ts";

import classes from "./EmojiPicker.module.css";

/** One of the company's own emoji, an uploaded image picked by its `:shortcode:`. */
export type CustomEmoji = {
  /** What selecting it hands back, `:partyparrot:`. */
  shortcode: string;
  /** What search matches, "party parrot". */
  label: string;
  /** Its other names, without colons: search matches them too. */
  aliases?: ReadonlyArray<string>;
  /** The image, served from Graffiti: an animation plays. */
  src: string;
  /** An animation's first frame, drawn instead for people who ask for less motion. */
  stillSrc?: string | null;
};

type EmojiPickerProps = {
  /**
   * What was picked: an emoji itself (in the chosen skin tone), a company emoji's `:shortcode:`,
   * or a mark's code in its color, `:brand-jira-orange:`.
   */
  onSelect: (pick: string) => void;
  /** What's already chosen, in the same form, marked in the grid and named in the foot. */
  selected?: string | null;
  custom?: ReadonlyArray<CustomEmoji>;
  /** Offers icons (services', products', and VoidZero's marks) after the emoji, with a color. Reactions leave them out. */
  icons?: boolean;
  /** What no color means where the icon goes: the text's, or a team's. */
  noColorLabel?: string;
  /** Opens scrolled to the icons, for a place that's mostly given an icon (a team's mark). */
  opensAtIcons?: boolean | undefined;
  height?: number | undefined;
  autoFocus?: boolean | undefined;
};

/** Cells per row, which the picker's width follows from. */
const COLUMNS = 9;
const ROOT_STYLE: CSSProperties & Record<"--picker-columns", number> = {
  "--picker-columns": COLUMNS,
};

const NO_CUSTOM: ReadonlyArray<CustomEmoji> = [];
const NO_RECENT: ReadonlyArray<string> = [];

/** Emojibase's groups as the picker names and marks them. */
const EMOJI_SECTION_LOOKS: ReadonlyMap<EmojiGroup, { label: string; icon: Icon }> = new Map([
  [0, { label: "Smileys", icon: SmileyIcon }],
  [1, { label: "People", icon: HandWavingIcon }],
  [3, { label: "Animals and nature", icon: PawPrintIcon }],
  [4, { label: "Food and drink", icon: HamburgerIcon }],
  [5, { label: "Travel and places", icon: AirplaneIcon }],
  [6, { label: "Activities", icon: SoccerBallIcon }],
  [7, { label: "Objects", icon: LightbulbIcon }],
  [8, { label: "Symbols", icon: HeartIcon }],
  [9, { label: "Flags", icon: FlagIcon }],
]);

/** The skin tone button's hand, by tone: none, then light to dark. */
const HANDS = ["👋", "👋🏻", "👋🏼", "👋🏽", "👋🏾", "👋🏿"];

/**
 * The picker for emoji, company emoji, and icons: one grid of sections, each loaded when it
 * scrolls near, a bar that jumps between them, search across all of them, skin tones, the
 * viewer's recent picks first, and a foot naming what's under the pointer or the arrow keys with
 * its code. Icons come with a color, which the code carries.
 */
export function EmojiPicker(props: EmojiPickerProps): ReactElement {
  return (
    <Suspense fallback={<PickerBody {...props} recent={NO_RECENT} onPicked={ignore} />}>
      <WithRecent {...props} />
    </Suspense>
  );
}

/** The picker with the viewer's recent picks, which it keeps as they pick. */
function WithRecent(props: EmojiPickerProps): ReactElement {
  const fate = useFateClient();
  const { viewer: ref } = useRequest({ viewer: { view: PickerRecentView } });
  const viewer = useLiveView(PickerRecentView, ref);
  const addRecent = useBackgroundFateAction(
    fate.actions.viewer.addPickerRecent.with(PickerRecentView),
  );
  const record = useCallback((pick: string) => addRecent({ input: { pick } }), [addRecent]);
  return <PickerBody {...props} recent={viewer?.pickerRecent ?? NO_RECENT} onPicked={record} />;
}

function PickerBody({
  onSelect,
  selected = null,
  custom = NO_CUSTOM,
  icons = false,
  noColorLabel = "Text color",
  opensAtIcons = false,
  height = 280,
  autoFocus = false,
  recent,
  onPicked,
}: EmojiPickerProps & {
  recent: ReadonlyArray<string>;
  onPicked: (pick: string) => void;
}): ReactElement {
  useLoadedResources();
  const company = useGraffitiCompany();
  const unavailable = useUnavailableServices();
  const selectedIcon = selected?.startsWith(":") ? parseIconCode(selected.slice(1, -1)) : null;
  const [query, setQuery] = useState("");
  const searched = useDeferredValue(query.trim());
  const [tone, setTone] = useLocalStorage({ key: "graffiti-skin-tone", defaultValue: 0 });
  const [color, setColor] = useState<ToolColor | null>(selectedIcon?.color ?? null);
  const [topRow, setTopRow] = useState(0);
  const [active, setActive] = useState<PickerCell | null>(null);
  const [hovered, setHovered] = useState<PickerItem | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const list = useRef<LongListHandle>(null);
  const shortcodes = EMOJI_SHORTCODES.useValue();

  const byShortcode = new Map(custom.map((emoji) => [emoji.shortcode, emoji]));
  // An emoji-only picker (reactions) leaves out icons picked elsewhere.
  const recentShown = icons ? recent : recent.filter((pick) => !isIconPick(pick));
  const sections: Array<PickerSection> = [];
  if (recentShown.length > 0) {
    sections.push({
      id: "recent",
      label: "Recent",
      icon: ClockCounterClockwiseIcon,
      items: recentShown.map((pick) => recentItem(pick, byShortcode, shortcodes)),
      size: recentShown.length,
    });
  }
  if (custom.length > 0) {
    sections.push({
      id: "company",
      label: `${company.name} emoji`,
      icon: BuildingsIcon,
      items: custom.map(companyItem),
      size: custom.length,
    });
  }
  for (const group of EMOJI_GROUPS) {
    const look = EMOJI_SECTION_LOOKS.get(group);
    const entries = EMOJI_SECTIONS.get(group)?.peek() ?? null;
    if (look) {
      sections.push({
        id: `emoji-${group}`,
        ...look,
        items: entries?.map((entry) => emojiItem(entry, shortcodes)) ?? null,
        size: emojiSectionSize(group),
      });
    }
  }
  if (icons) {
    const marks = MARK_ICONS.peek()?.PICKABLE_MARKS;
    if (marks) {
      const services = marks.brand.filter((mark) => !unavailable.some((id) => id === mark.name));
      sections.push({
        ...markSection("services", "Services", PlugsConnectedIcon, services),
        styled: true,
      });
    } else {
      // Held in place until the marks load, which starts once it's near.
      sections.push({
        id: "services",
        label: "Services",
        icon: PlugsConnectedIcon,
        styled: true,
        items: null,
        size: COLUMNS * 2,
      });
    }
  }

  const searching = searched !== "";
  const shown = searching ? searchSections(sections, searched) : sections;
  const layout = layoutPicker(shown, COLUMNS);
  const rows = cellRows(layout);
  const scrollTop = layout.rows[topRow]?.top ?? 0;
  const current = searching ? null : sectionAt(layout, scrollTop);

  // Each section loads once it's within a viewport of being shown; a search loads them all.
  const near = layout.rows.flatMap((row) =>
    row.kind === "header" && row.section.items === null && isNear(row.top, scrollTop, height)
      ? [row.section.id]
      : [],
  );
  const wanted = (searching ? sections.map((section) => section.id) : near).join(" ");
  useEffect(() => {
    for (const id of wanted.split(" ")) {
      loadSectionData(id);
    }
  }, [wanted]);

  // Scrolls to the icons once, as it opens, when asked to.
  const hasIcons = icons && opensAtIcons && layout.tops.has("services");
  const openedAtIcons = useRef(false);
  useEffect(() => {
    if (!openedAtIcons.current && hasIcons) {
      openedAtIcons.current = true;
      list.current?.scrollTo(headerKey("services"), "start");
    }
  }, [hasIcons]);

  const activeItem = active ? (rows[active.row]?.[active.column] ?? null) : null;
  const selectedKey = keyOfPick(selected);
  const footItem =
    hovered ??
    activeItem ??
    (selectedKey
      ? (shown.flatMap((section) => section.items ?? []).find((item) => item.key === selectedKey) ??
        null)
      : null);

  const valueOf = (item: PickerItem): string => {
    switch (item.kind) {
      case "emoji":
        return toned(item, tone);
      case "icon":
        return `:${formatIconCode({ set: item.set, name: item.name, color })}:`;
      default:
        return item.key;
    }
  };
  const pick = (item: PickerItem) => {
    const value = valueOf(item);
    onSelect(value);
    onPicked(value);
  };

  const scrollToRow = (cell: PickerCell) => {
    const row = layout.rows.filter((each) => each.kind === "cells" && each.items)[cell.row];
    if (row) {
      list.current?.scrollTo(row.key);
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      const target = activeItem ?? (searching ? rows[0]?.[0] : undefined);
      if (target) {
        event.preventDefault();
        pick(target);
      }
      return;
    }
    if (
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight" &&
      event.key !== "ArrowUp" &&
      event.key !== "ArrowDown" &&
      event.key !== "PageUp" &&
      event.key !== "PageDown"
    ) {
      return;
    }
    if (
      rows.length === 0 ||
      (!active && (event.key === "ArrowLeft" || event.key === "ArrowRight") && query)
    ) {
      return;
    }
    event.preventDefault();
    setHovered(null);
    let next: PickerCell = active ?? { row: 0, column: 0 };
    if (active) {
      if (event.key === "PageUp" || event.key === "PageDown") {
        const page = Math.max(1, Math.floor(height / 34) - 1);
        const row = Math.min(
          rows.length - 1,
          Math.max(0, active.row + (event.key === "PageDown" ? page : -page)),
        );
        next = { row, column: Math.min(active.column, (rows[row]?.length ?? 1) - 1) };
      } else {
        next = moveCell(rows, active, event.key);
      }
    }
    setActive(next);
    scrollToRow(next);
  };
  const jump = (id: string) => {
    list.current?.scrollTo(headerKey(id), "start");
  };

  const loading = searching && shown.length === 0 && sections.some((section) => !section.items);
  return (
    <div className={classes.root} style={ROOT_STYLE}>
      <div className={classes.toolbar}>
        <label className={classes.search}>
          <MagnifyingGlassIcon size={14} aria-hidden />
          <input
            className={classes.searchInput}
            placeholder={icons ? "Search emoji and icons" : "Search emoji"}
            aria-label={icons ? "Search emoji and icons" : "Search emoji"}
            // A popover's picker takes focus as it opens, to type a search straight away.
            autoFocus={autoFocus}
            value={query}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
              setActive(null);
              viewport.current?.scrollTo({ top: 0 });
            }}
            onKeyDown={onKeyDown}
          />
        </label>
        <Tooltip label="Change skin tone" openDelay={300}>
          <button
            type="button"
            className={classes.skinTone}
            aria-label="Change skin tone"
            onClick={() => setTone((tone + 1) % HANDS.length)}
          >
            {HANDS[tone] ?? HANDS[0]}
          </button>
        </Tooltip>
      </div>
      {!searching && (
        <div className={classes.bar}>
          {sections.map((section) => {
            const SectionIcon = section.icon;
            const isCurrent = current === section.id;
            return (
              <Tooltip key={section.id} label={section.label} openDelay={300}>
                <UnstyledButton
                  className={classes.barButton}
                  aria-label={section.label}
                  data-current={isCurrent || undefined}
                  onClick={() => jump(section.id)}
                >
                  <SectionIcon size={15} weight={isCurrent ? "fill" : "regular"} />
                </UnstyledButton>
              </Tooltip>
            );
          })}
        </div>
      )}
      <div
        ref={viewport}
        className={classes.viewport}
        style={{ height }}
        onMouseLeave={() => setHovered(null)}
      >
        {loading ? (
          <div className={classes.message}>
            <Loader size="sm" />
          </div>
        ) : shown.length === 0 ? (
          <div className={classes.message}>
            <Text size="sm" c="dimmed">
              {icons ? "No emoji or icons match" : "No emoji match"} “{searched}”.
            </Text>
          </div>
        ) : (
          <LongList
            ref={list}
            role="grid"
            label={icons ? "Emoji and icons" : "Emoji"}
            rows={layout.rows}
            rowKey={keyOfRow}
            rowHeight={heightOfRow}
            onView={(view) => setTopRow(view.from)}
          >
            {(row) => {
              const style: CSSProperties = { height: row.height };
              if (row.kind === "header") {
                return (
                  <div style={style}>
                    <div className={classes.category}>
                      <span>{row.section.label}</span>
                    </div>
                    {row.section.styled && (
                      <ColorRow value={color} onChange={setColor} noColorLabel={noColorLabel} />
                    )}
                  </div>
                );
              }
              if (!row.items) {
                return <div style={style} aria-hidden />;
              }
              const rowIndex = rows.indexOf(row.items);
              return (
                <CellRow style={style}>
                  {row.items.map((item, column) => (
                    <button
                      key={item.key}
                      type="button"
                      role="gridcell"
                      tabIndex={-1}
                      className={classes.emoji}
                      aria-label={item.label}
                      data-active={
                        hovered === item ||
                        (active?.row === rowIndex && active.column === column) ||
                        undefined
                      }
                      data-selected={item.key === selectedKey || undefined}
                      aria-selected={item.key === selectedKey}
                      onMouseEnter={() => setHovered(item)}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pick(item)}
                    >
                      <PickerGlyph
                        item={item}
                        tone={tone}
                        color={color}
                        custom={byShortcode}
                        size={22}
                      />
                    </button>
                  ))}
                </CellRow>
              );
            }}
          </LongList>
        )}
      </div>
      <Group gap={10} wrap="nowrap" className={classes.foot}>
        {footItem ? (
          <>
            <PickerGlyph item={footItem} tone={tone} color={color} custom={byShortcode} size={24} />
            <Text fz="sm" fw={600} truncate>
              {footItem.label}
            </Text>
            <Text fz="xs" c="dimmed" ff="monospace" truncate flex={1}>
              {codeOf(footItem, valueOf(footItem), shortcodes)}
            </Text>
          </>
        ) : (
          <Text fz="xs" c="dimmed">
            {icons ? "Pick an emoji or an icon" : "Pick an emoji"}
          </Text>
        )}
      </Group>
    </div>
  );
}

function ignore(): void {}

function keyOfRow(row: PickerRow): string {
  return row.key;
}

function heightOfRow(row: PickerRow | undefined): number {
  return row?.height ?? 0;
}

/** A row of the grid's cells, which says which one it is of how many. */
function CellRow({ style, children }: { style: CSSProperties; children: ReactNode }) {
  return (
    <div role="row" {...useRowPlace()} className={classes.row} style={style}>
      {children}
    </div>
  );
}

/** Whether a section starting at `top` is within a viewport of being shown. */
function isNear(top: number, scrollTop: number, height: number): boolean {
  return top < scrollTop + 2 * height && top > scrollTop - 4 * height;
}

/** Starts loading the data a section shows, by its id. */
function loadSectionData(id: string): void {
  if (id === "services") {
    MARK_ICONS.load().catch(ignore);
    return;
  }
  const group = EMOJI_GROUPS.find((known) => `emoji-${known}` === id);
  if (group !== undefined) {
    EMOJI_SECTIONS.get(group)?.load().catch(ignore);
  }
}

/** An emoji in the chosen skin tone, where it has them. */
function toned(item: Extract<PickerItem, { kind: "emoji" }>, tone: number): string {
  return (tone > 0 && item.skins?.[tone - 1]) || item.emoji;
}

/** Whether a pick is an icon's code rather than an emoji or a company emoji. */
function isIconPick(pick: string): boolean {
  return pick.startsWith(":") && parseIconCode(pick.slice(1, -1)) !== null;
}

/** The grid key a pick marks as selected: an emoji without its skin tone, an icon without style. */
function keyOfPick(pick: string | null): string | null {
  if (!pick) {
    return null;
  }
  if (pick.startsWith(":") && pick.endsWith(":")) {
    const icon = parseIconCode(pick.slice(1, -1));
    return icon ? `${icon.set}-${icon.name}` : pick;
  }
  return pick.replaceAll(/[\u{1F3FB}-\u{1F3FF}]/gu, "");
}

function emojiItem(entry: EmojiEntry, shortcodes: EmojiShortcodes | null): PickerItem {
  const [emoji, label, , tags, skins] = entry;
  return {
    kind: "emoji",
    key: emoji,
    emoji,
    label: label.charAt(0).toUpperCase() + label.slice(1),
    skins: skins ?? null,
    terms: [tags, ...(shortcodes ? shortcodesOf(shortcodes, emoji) : [])],
  };
}

function companyItem(emoji: CustomEmoji): PickerItem {
  return {
    kind: "company",
    key: emoji.shortcode,
    label: emoji.shortcode,
    src: emoji.src,
    stillSrc: emoji.stillSrc ?? null,
    terms: [emoji.label, ...(emoji.aliases ?? [])],
  };
}

function markSection(
  id: string,
  label: string,
  icon: Icon,
  marks: ReadonlyArray<PickableMark>,
): PickerSection {
  return {
    id,
    label,
    icon,
    size: marks.length,
    items: marks.map((mark) => ({
      kind: "icon",
      key: `${mark.set}-${mark.name}`,
      set: mark.set,
      name: mark.name,
      label: mark.label,
      icon: mark.icon,
      terms: [`${mark.set}-${mark.name}`],
    })),
  };
}

/** A recent pick, named as well as what's loaded can say. */
function recentItem(
  pick: string,
  custom: ReadonlyMap<string, CustomEmoji>,
  shortcodes: EmojiShortcodes | null,
): PickerItem {
  const icon = pick.startsWith(":") ? parseIconCode(pick.slice(1, -1)) : null;
  const label = icon
    ? iconLabel(icon.name)
    : (custom.get(pick)?.shortcode ??
      (shortcodes ? shortcodesOf(shortcodes, pick)[0]?.replaceAll("_", " ") : undefined) ??
      pick);
  return {
    kind: "recent",
    key: pick,
    label: label.charAt(0).toUpperCase() + label.slice(1),
    terms: [],
  };
}

/** What the foot writes beside an item's name: its code, or an emoji's first shortcode. */
function codeOf(item: PickerItem, value: string, shortcodes: EmojiShortcodes | null): string {
  if (item.kind === "emoji" || (item.kind === "recent" && !value.startsWith(":"))) {
    const name = shortcodes ? shortcodesOf(shortcodes, item.key)[0] : undefined;
    return name ? `:${name}:` : "";
  }
  return value;
}

/** An item as the grid and the foot draw it. */
function PickerGlyph({
  item,
  tone,
  color,
  custom,
  size,
}: {
  item: PickerItem;
  tone: number;
  color: ToolColor | null;
  custom: ReadonlyMap<string, CustomEmoji>;
  size: number;
}): ReactElement {
  switch (item.kind) {
    case "emoji":
      return <span style={{ fontSize: size }}>{toned(item, tone)}</span>;
    case "company":
      return (
        <EmojiImage
          emoji={{ name: item.key, src: item.src, stillSrc: item.stillSrc }}
          alt=""
          className={classes.image}
        />
      );
    case "icon":
      return (
        <PickedIcon
          code={formatIconCode({ set: item.set, name: item.name, color })}
          size={size - 2}
        />
      );
    case "recent": {
      const emoji = custom.get(item.key);
      if (emoji) {
        return (
          <EmojiImage
            emoji={{ name: emoji.shortcode, src: emoji.src, stillSrc: emoji.stillSrc ?? null }}
            alt=""
            className={classes.image}
          />
        );
      }
      if (item.key.startsWith(":")) {
        return <PickedIcon code={item.key.slice(1, -1)} size={size - 2} />;
      }
      return <span style={{ fontSize: size }}>{item.key}</span>;
    }
  }
}

/** No color, then the palette's, each named in a tip and drawn as a swatch. */
function ColorRow({
  value,
  onChange,
  noColorLabel,
}: {
  value: ToolColor | null;
  onChange: (color: ToolColor | null) => void;
  noColorLabel: string;
}): ReactElement {
  const choices: ReadonlyArray<{ color: ToolColor | null; label: string }> = [
    { color: null, label: noColorLabel },
    ...TOOL_COLORS.map((color) => ({
      color,
      label: color.charAt(0).toUpperCase() + color.slice(1),
    })),
  ];
  return (
    <div className={classes.colors}>
      {choices.map((choice) => (
        <Tooltip key={choice.label} label={choice.label} openDelay={300}>
          <UnstyledButton
            className={classes.swatch}
            aria-label={choice.label}
            aria-pressed={choice.color === value}
            data-none={choice.color === null || undefined}
            style={choice.color ? { background: tintText(choice.color) } : undefined}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onChange(choice.color)}
          />
        </Tooltip>
      ))}
    </div>
  );
}
