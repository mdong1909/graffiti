import { useHeldRows } from "@graffiti/client/search/useHeldRows.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { SearchPickKind } from "@graffiti/shared/search/log.ts";
import { describeSearch } from "@graffiti/shared/tags/vocabulary.ts";
import type { TeamSession } from "@graffiti/shared/types/team/team-session.ts";
import { rankBySearch } from "@graffiti/shared/utils/search-match.ts";
import {
  SearchBox,
  SearchEmpty,
  SearchGroup,
  SearchOption,
} from "@graffiti/shell/search/SearchBox.tsx";
import { useRemoteSearch } from "@graffiti/shell/search/useRemoteSearch.ts";
import { ToolStageBadge } from "@graffiti/shell/ToolStageBadge.tsx";
import { Badge } from "@graffiti/ui/Badge";
import { SkeletonRows } from "@graffiti/ui/loading/Skeletons";
import { Mark } from "@graffiti/ui/Mark";
import type { MarkColor } from "@graffiti/ui/Mark";
import { ResultRow } from "@graffiti/ui/ResultRow";
import { SearchHighlight } from "@graffiti/ui/SearchHighlight";
import { ShortcutHint } from "@graffiti/ui/ShortcutHint";
import { defineShortcut, useShortcut, useShortcutProps } from "@graffiti/ui/shortcuts";
import type { Shortcut } from "@graffiti/ui/shortcuts";
import { useAppearance } from "@graffiti/ui/theme/useAppearance";
import { Box, Text, useCombobox } from "@mantine/core";
import {
  KeyIcon,
  MagnifyingGlassIcon,
  MonitorIcon,
  MoonIcon,
  SunIcon,
  UserIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useState } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import { useFateClient } from "react-fate";
import { groupBy, sortBy } from "remeda";

import { useSession } from "~/client/auth/session";
import { toHref } from "~/client/url/href";
import { ANYWHERE } from "~/shared/anywhere-shortcuts";
import { resultsPath } from "~/shared/estate-search";
import { formatSearchPath } from "~/tools/files/paths";
import { getVisibleTools, isToolLocked } from "~/tools/registry";

import { getSearchedPlaces } from "./app-places";
import { getSearchSources, searchSource } from "./search-sources";
import type { SearchResult } from "./search-sources";
import { useSearchLog } from "./use-search-log";

import classes from "./app-search.module.css";

/** Puts the cursor in the search. */
export const SEARCH = defineShortcut({
  id: "search",
  keys: ["mod+K", "/"],
  does: "Search",
  icon: MagnifyingGlassIcon,
  group: ANYWHERE,
});

/** The one search, in the bar of every signed-in page: the estate's tags and records, and the app's pages. */
export const AppSearch = () => {
  const { team } = useSession();
  const access = team?.access ?? null;

  const router = useRouter();
  const fate = useFateClient();
  const { update: updateAppearance } = useAppearance();

  const store = useCombobox({ onDropdownOpen: () => store.selectFirstOption() });
  const { targetRef } = store;

  const [query, setQuery] = useState("");
  const words = query.trim();

  const remote = useRemoteSearch({
    query: words,
    scope: null,
    sources: getSearchSources(access),
    search: async (_source, asked) => ({
      status: "ok" as const,
      ...(await searchSource(fate, asked)),
    }),
  });

  // An answer to what was typed before is no answer: Enter would open a file that doesn't match.
  const answers = remote.loading ? [] : remote.groups;
  const results = answers.flatMap(({ response }) =>
    response.status === "ok" ? response.results : [],
  );
  const files = results.filter((r) => r.group === "Files");
  const places = words === "" ? [] : rankBySearch(getPlaces(team), words, ({ title }) => title);
  const themes = words === "" ? [] : rankBySearch(THEMES, words, ({ title }) => `${title} mode`);

  const remoteCount = answers.reduce(
    (sum, { response }) =>
      response.status === "ok" ? sum + (response.total ?? response.results.length) : sum,
    0,
  );

  const { onFocus, onBlur, onPick } = useSearchLog({
    words,
    resultCount: remoteCount + places.length + themes.length,
    isAnswered:
      access !== null && hasPermission(access, "files.view") && !remote.loading && !remote.failed,
  });

  const getPick = (id: string) => {
    if (id === ALL_RESULTS) {
      return { kind: "allResults", id } as const;
    }

    if (id === ALL_FILES) {
      return { kind: "allFiles", id } as const;
    }

    const result = results.find((item) => item.id === id);

    if (result) {
      return { kind: PICK_KINDS[result.group], id };
    }

    return { kind: themes.some((theme) => theme.id === id) ? "theme" : "page", id } as const;
  };

  const { rows, rankedKey, holdForKeys, listProps } = useHeldRows(
    [
      ...sortBy(results, ({ isGoTo }) => !isGoTo).map((item) =>
        toRow(item.isGoTo ? "Exact match" : item.group, item),
      ),
      ...places.map((item) => toRow("Go to", item)),
      ...themes.map((item) => toRow("Theme", item)),
    ],
    words,
  );
  const sections = groupRows(rows);

  const onOptionSubmit = (id: string) => {
    const theme = themes.find((item) => item.id === id);

    onPick(getPick(id));

    const item = [...results, ...places].find((option) => option.id === id);

    if (theme) {
      updateAppearance({ mode: theme.mode });
    }

    if (item) {
      void router.visit(toHref(item.href));
    }

    if (id === ALL_RESULTS) {
      void router.visit(toHref(resultsPath(words)));
    }
    if (id === ALL_FILES) {
      void router.visit(toHref(formatSearchPath(words)));
    }

    setQuery("");
    store.closeDropdown();
    targetRef.current?.blur();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      holdForKeys();
    }
  };

  useShortcut(SEARCH, () => targetRef.current?.focus(), { inText: true });

  const shortcutProps = useShortcutProps(SEARCH);

  return (
    <SearchBox
      store={store}
      label="Search"
      placeholder="Search Graffiti…"
      query={query}
      onQueryChange={(next) => {
        setQuery(next);
        store.openDropdown();
      }}
      onScopeChange={() => {}}
      chips={[]}
      rightSection={<ShortcutHint shortcut={SEARCH} />}
      onOptionSubmit={onOptionSubmit}
      resultsKey={rankedKey}
      dropdownHidden={words === ""}
      inputProps={{ ...shortcutProps, onFocus, onBlur, onKeyDown }}
    >
      <SearchHighlight query={words}>
        <div {...listProps}>
          {sections.map(({ label, items }) => (
            <SearchGroup key={label} label={label}>
              {items.map((item) => (
                <ResultOption
                  key={item.id}
                  {...item}
                  onOpenAside={() => onPick(getPick(item.id))}
                />
              ))}
            </SearchGroup>
          ))}
        </div>

        {/* Under the rows, so they don't move when it goes. */}
        {remote.loading && (
          <Box p="xs">
            <SkeletonRows columns={1} count={3} avatar={28} lines={[180, 120]} spacing="sm" />
          </Box>
        )}

        {remoteCount > 0 && (
          <SearchOption value={ALL_RESULTS}>
            <ResultRow
              icon={<Mark color="gray" icon={MagnifyingGlassIcon} />}
              title={`Show all results (${remoteCount})`}
            />
          </SearchOption>
        )}
        {files.length > 1 && (
          <SearchOption value={ALL_FILES}>
            <ResultRow
              icon={<Mark color="gray" icon={MagnifyingGlassIcon} />}
              title={`Show every file for “${describeSearch(words)}”`}
            />
          </SearchOption>
        )}

        {remote.failed && sections.length > 0 && (
          <Text size="xs" c="dimmed" p="xs">
            Part of the search failed, so some results may be missing.
          </Text>
        )}

        {!remote.loading && sections.length === 0 && (
          <SearchEmpty>
            {remote.failed
              ? "The search didn’t work. Try again."
              : `Nothing matches “${describeSearch(words)}”`}
          </SearchEmpty>
        )}
      </SearchHighlight>
    </SearchBox>
  );
};

const PICK_KINDS = {
  Tags: "tag",
  Files: "file",
  Issues: "issue",
  Equipment: "equipment",
  Vendors: "vendor",
  Tenders: "tender",
  Map: "map",
} as const satisfies Record<SearchResult["group"], SearchPickKind>;

const ALL_RESULTS = "all-results";
const ALL_FILES = "all-files";

type ResultOptionProps = Pick<SearchResult, "id" | "title" | "subtitle" | "icon" | "color"> &
  Partial<Pick<SearchResult, "href" | "status">> &
  Pick<Place, "alpha" | "shortcut"> & {
    /** Opened with a modifier key, so in a new tab, which leaves the search as it is. */
    onOpenAside: () => void;
  };

const ResultOption = ({
  id,
  title,
  subtitle,
  alpha,
  icon,
  color,
  href,
  status,
  shortcut,
  onOpenAside,
}: ResultOptionProps) => {
  const row = (
    <ResultRow
      icon={<Mark color={color} icon={icon} />}
      title={title}
      subtitle={subtitle}
      badge={alpha && <ToolStageBadge tool={{ name: () => title, alpha }} explains={false} />}
      label={
        status && (
          <Badge tone={status.tone} size="xs">
            {status.label}
          </Badge>
        )
      }
      action={shortcut && <ShortcutHint shortcut={shortcut} />}
    />
  );

  return (
    <SearchOption value={id}>
      {href ? (
        <a
          href={href}
          tabIndex={-1}
          className={classes.link}
          onClick={(event) => onLinkClick(event, onOpenAside)}
        >
          {row}
        </a>
      ) : (
        row
      )}
    </SearchOption>
  );
};

/** A plain click is the option's to answer. One with a modifier key is the browser's, for a new tab. */
const onLinkClick = (event: MouseEvent, onOpenAside: () => void) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    event.stopPropagation();
    onOpenAside();
    return;
  }

  event.preventDefault();
};

type RowItem = Omit<ResultOptionProps, "onOpenAside">;

const toRow = (section: string, item: RowItem) => ({ key: `${section}:${item.id}`, section, item });

const groupRows = (rows: ReadonlyArray<ReturnType<typeof toRow>>) =>
  Object.entries(groupBy(rows, ({ section }) => section)).map(([label, grouped]) => ({
    label,
    items: grouped.map(({ item }) => item),
  }));

type Place = {
  id: string;
  title: string;
  subtitle?: string;
  alpha?: true;
  href: string;
  icon: Icon;
  color: MarkColor;
  shortcut?: Shortcut;
};

const getPlaces = (team: TeamSession | null): Array<Place> => [
  ...getVisibleTools(team?.access ?? null).map((tool) => ({
    id: tool.href,
    title: tool.name,
    subtitle: isToolLocked(tool, team) ? "Locked" : tool.description,
    alpha: tool.alpha,
    href: tool.href,
    icon: tool.icon,
    color: tool.color,
    shortcut: tool.shortcut,
  })),
  ...getSearchedPlaces(team?.access ?? null).map(({ name, href, icon, color, shortcut }) => ({
    id: href,
    title: name,
    href,
    icon,
    color,
    shortcut,
  })),
  {
    id: "profile",
    title: "Profile",
    subtitle: "Settings",
    href: "/settings",
    icon: UserIcon,
    color: "gray",
  },
  {
    id: "password",
    title: "Password",
    subtitle: "Settings",
    href: "/settings#security",
    icon: KeyIcon,
    color: "gray",
  },
];

const THEMES = [
  { id: "theme-light", title: "Light theme", icon: SunIcon, color: "gray", mode: "light" },
  { id: "theme-dark", title: "Dark theme", icon: MoonIcon, color: "gray", mode: "dark" },
  { id: "theme-system", title: "System theme", icon: MonitorIcon, color: "gray", mode: "auto" },
] as const;
