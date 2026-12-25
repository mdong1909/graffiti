import { findCountLabel, findRanges } from "@graffiti/client/find.ts";
import type { LongListHandle, RowMatch } from "@graffiti/client/long-list/index.ts";
import { untilReaderMoves } from "@graffiti/client/settling.ts";
import { ActionIcon, Group, Stack, Text, TextInput, Tooltip } from "@mantine/core";
import { CaretDownIcon, CaretUpIcon, MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";

import { defineShortcut, defineShortcutGroup } from "./shortcuts/index.ts";
import { useShortcut } from "./shortcuts/react.tsx";

import classes from "./FindBar.module.css";

// The highlights' names, which `FindBar.module.css` styles.
const ALL = "graffiti-find";
const CURRENT = "graffiti-find-current";

const ON_A_PAGE_WITH_FIND = defineShortcutGroup({
  id: "find",
  label: "On a page with Find",
  icon: MagnifyingGlassIcon,
  color: "yellow",
  where: "place",
});

/** ⌘F, which opens `<FindBar>` instead of the browser's find. An app adds it to its shortcut list. */
export const FIND_ON_PAGE = defineShortcut({
  id: "find.open",
  keys: "mod+F",
  does: "Find on this page",
  icon: MagnifyingGlassIcon,
  group: ON_A_PAGE_WITH_FIND,
});

/**
 * Find in what a part of the page shows, from ⌘F (`FIND_ON_PAGE`), text fields included, while it's
 * mounted. Every match under `root` is highlighted with the CSS Custom Highlight API, which leaves
 * the page's markup alone; Enter and Shift+Enter go to the next and previous one, opening any
 * `<details>` it's in and scrolling it to the middle, and Esc closes it. Matches are found again as
 * the content under `root` changes. It draws nothing until it opens, or opens at once with
 * `initialQuery` (a search's words). Put it outside `root`, where the page wants it, such as a
 * sticky bar over a long page.
 *
 * Most of a `LongList`'s rows aren't on the page. Given the list, it looks through every row's
 * `rowText` instead, and brings the row with the match on screen. Say in `note` when the list has
 * more that isn't loaded.
 */
export function FindBar({
  root,
  list,
  placeholder,
  initialQuery,
  note,
  onOpened,
}: {
  root: RefObject<HTMLElement | null>;
  /** The long list under `root`, whose rows aren't all on the page. */
  list?: RefObject<Pick<LongListHandle, "find" | "isInRow" | "scrollTo"> | null> | undefined;
  /** What it finds in: "Find in this thread". */
  placeholder: string;
  initialQuery?: string | undefined;
  /**
   * Under the field: what it doesn't look in, such as messages that aren't loaded. A function says it
   * for what's typed.
   */
  note?: ReactNode | ((query: string) => ReactNode);
  /** Called as it opens and closes, for a page that draws more of its content for it to find. */
  onOpened?: ((opened: boolean) => void) | undefined;
}) {
  const [opened, setOpened] = useState(initialQuery !== undefined);
  const [query, setQuery] = useState(initialQuery ?? "");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    onOpened?.(opened);
  }, [onOpened, opened]);
  useShortcut(
    FIND_ON_PAGE,
    () => {
      setOpened(true);
      input.current?.select();
    },
    { inText: true },
  );
  return opened ? (
    <FindRow
      root={root}
      list={list}
      input={input}
      placeholder={placeholder}
      note={typeof note === "function" ? note(query) : note}
      query={query}
      onQuery={setQuery}
      onClose={() => setOpened(false)}
    />
  ) : null;
}

/** A match: text on the page, or in a long list's row, which may not be drawn. */
type FoundMatch = { readonly range: Range } | RowMatch;

/** What was found for a query, and which match is the current one. */
interface FoundMatches {
  readonly query: string;
  readonly matches: ReadonlyArray<FoundMatch>;
  readonly current: number;
}

function FindRow({
  root,
  list,
  input,
  placeholder,
  note,
  query,
  onQuery,
  onClose,
}: {
  root: RefObject<HTMLElement | null>;
  list: RefObject<Pick<LongListHandle, "find" | "isInRow" | "scrollTo"> | null> | undefined;
  input: RefObject<HTMLInputElement | null>;
  placeholder: string;
  note: ReactNode;
  query: string;
  onQuery: (query: string) => void;
  onClose: () => void;
}) {
  // For a moment after a letter it's still about the word before, so its count stays until the new
  // one is known. A screen reader would read out anything said in between.
  const [found, setFound] = useState<FoundMatches>({ query: "", matches: [], current: 0 });
  const { matches } = found;
  // Scrolls to the current match when someone moves to it, not when the content changes under it.
  const scrollTo = useRef(true);
  // For a moment after going to a match, it's gone to again as the page around it settles: content
  // that arrives draws its part of the page again, closed and somewhere else.
  const settling = useRef(false);
  const stopSettling = useRef<() => void>(() => {});
  useEffect(() => () => stopSettling.current(), []);
  // Marks the current match in a long list's row, once the row is drawn.
  const markRow = useRef<(found: ReadonlyArray<Range>) => void>(() => {});
  const at = matches.length === 0 ? -1 : Math.min(found.current, matches.length - 1);

  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, [input]);

  useEffect(() => {
    const element = root.current;
    if (element === null) {
      return;
    }
    const find = () => {
      const ranges = findRanges(element, query);
      // A list keeps what it found until its rows change, so this is the same array until then.
      const next = list?.current?.find(query) ?? ranges.map((range) => ({ range }));
      setFound((now) =>
        now.query !== query
          ? { query, matches: next, current: 0 }
          : now.matches === next
            ? now
            : { ...now, matches: next, current: placeAfter(now, next) },
      );
      CSS.highlights.set(ALL, new Highlight(...ranges));
      markRow.current(ranges);
    };
    find();
    const observer = new MutationObserver(find);
    observer.observe(element, {
      childList: true,
      subtree: true,
      characterData: true,
      // Rows that arrive out of view change only the empty space a list keeps for them.
      ...(list && { attributes: true, attributeFilter: ["style"] }),
    });
    return () => {
      observer.disconnect();
      CSS.highlights.delete(ALL);
    };
  }, [root, list, query]);

  useEffect(() => {
    const match = matches[at];
    const element = root.current;
    if (match === undefined || element === null) {
      return;
    }
    const scroll = scrollTo.current || settling.current;
    if (scrollTo.current) {
      settling.current = true;
      stopSettling.current();
      stopSettling.current = untilReaderMoves(() => {
        settling.current = false;
      }, SETTLE_MS);
    }
    scrollTo.current = false;
    if ("range" in match) {
      CSS.highlights.set(CURRENT, new Highlight(match.range));
      if (scroll) {
        reveal(match.range);
      }
    } else {
      const { key, nth } = match;
      markRow.current = (found) => {
        const inRow = found.filter((range) => list?.current?.isInRow(range.startContainer, key));
        const range = inRow[Math.min(nth, inRow.length - 1)];
        if (range !== undefined) {
          CSS.highlights.set(CURRENT, new Highlight(range));
        }
      };
      if (scroll) {
        list?.current?.scrollTo(key, "center");
      }
      markRow.current(findRanges(element, found.query));
    }
    return () => {
      markRow.current = () => {};
      CSS.highlights.delete(CURRENT);
    };
  }, [matches, at, root, list, found.query]);

  const step = (by: number) => {
    if (matches.length > 0) {
      scrollTo.current = true;
      setFound({ ...found, current: (at + by + matches.length) % matches.length });
    }
  };

  const bar = (
    <Group className={classes.bar} gap={4} wrap="nowrap">
      <TextInput
        ref={input}
        className={classes.input}
        size="xs"
        placeholder={placeholder}
        aria-label={placeholder}
        leftSection={<MagnifyingGlassIcon size={14} />}
        value={query}
        onChange={(event) => {
          scrollTo.current = true;
          onQuery(event.currentTarget.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            step(event.shiftKey ? -1 : 1);
          } else if (event.key === "Escape") {
            event.preventDefault();
            onClose();
          }
        }}
      />
      <Text size="xs" c="dimmed" className={classes.count} aria-live="polite">
        {findCountLabel(found.query, matches.length, at)}
      </Text>
      <Tooltip label="Previous match">
        <ActionIcon
          variant="subtle"
          color="gray"
          size="sm"
          aria-label="Previous match"
          disabled={matches.length === 0}
          onClick={() => step(-1)}
        >
          <CaretUpIcon size={14} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label="Next match">
        <ActionIcon
          variant="subtle"
          color="gray"
          size="sm"
          aria-label="Next match"
          disabled={matches.length === 0}
          onClick={() => step(1)}
        >
          <CaretDownIcon size={14} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label="Close">
        <ActionIcon variant="subtle" color="gray" size="sm" aria-label="Close" onClick={onClose}>
          <XIcon size={14} />
        </ActionIcon>
      </Tooltip>
    </Group>
  );
  return (
    <Stack gap={4} role="search">
      {bar}
      {note}
    </Stack>
  );
}

/**
 * Where the current match is among `next`, found again after the content changed: content that
 * arrives before it moves it along. Content drawn again has new text, so when the match itself is
 * gone its place is counted from the nearest one that isn't.
 */
function placeAfter({ matches, current }: FoundMatches, next: ReadonlyArray<FoundMatch>): number {
  const places = new Map<Node | string, Map<number, number>>();
  next.forEach((match, place) => {
    const [where, nth] = whereOf(match);
    const there = places.get(where) ?? new Map<number, number>();
    places.set(where, there.set(nth, place));
  });
  for (let away = 0; away < matches.length; away += 1) {
    for (const by of [away, -away]) {
      const near = matches[current + by];
      const [where, nth] = near === undefined ? [undefined, 0] : whereOf(near);
      const place = where === undefined ? undefined : places.get(where)?.get(nth);
      if (place !== undefined) {
        return Math.min(Math.max(place - by, 0), next.length - 1);
      }
    }
  }
  return 0;
}

/** The text or the row a match is in, and where in it. */
function whereOf(match: FoundMatch): readonly [Node | string, number] {
  return "range" in match
    ? [match.range.startContainer, match.range.startOffset]
    : [match.key, match.nth];
}

/** How long a match is gone to again as the page settles around it. */
const SETTLE_MS = 5000;

/** Scrolls a match to the middle, opening any `<details>` it's in. */
function reveal(range: Range): void {
  const holder = range.startContainer.parentElement;
  for (let element = holder; element; element = element.parentElement) {
    if (element.tagName === "DETAILS" && !element.hasAttribute("open")) {
      element.setAttribute("open", "");
    }
  }
  holder?.scrollIntoView({ block: "center" });
}
