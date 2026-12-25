import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { rankBySearch } from "@graffiti/shared/utils/search-match.ts";
import {
  SearchBox,
  SearchEmpty,
  SearchGroup,
  SearchOption,
} from "@graffiti/shell/search/SearchBox.tsx";
import { useRemoteSearch } from "@graffiti/shell/search/useRemoteSearch.ts";
import { Badge } from "@graffiti/ui/Badge";
import { SkeletonRows } from "@graffiti/ui/loading/Skeletons";
import { Mark } from "@graffiti/ui/Mark";
import type { MarkColor } from "@graffiti/ui/Mark";
import { ResultRow } from "@graffiti/ui/ResultRow";
import { SearchHighlight } from "@graffiti/ui/SearchHighlight";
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
import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
import { useFateClient } from "react-fate";
import { useHotkeys } from "react-hotkeys-hook";

import { useSession } from "~/client/auth/session";
import { toHref } from "~/client/url/href";
import { formatSearchPath } from "~/tools/files/paths";
import { getVisibleTools } from "~/tools/registry";

import { getAppPlaces } from "./app-places";
import { ADMIN_SOURCE, FILES_SOURCE, searchSource } from "./search-sources";
import type { SearchResult } from "./search-sources";
import { findSearchedList, formatListSearchPath } from "./searched-lists";

import classes from "./app-search.module.css";

type AppSearchProps = {
  /** Takes the cursor as it appears, as on a phone, where a button opens it. */
  startsFocused?: boolean;
  /** Something was picked. */
  onPicked?: () => void;
};

/** The one search, in the bar of every signed-in page: the estate's files, the app's pages, and for an admin its people. */
export const AppSearch = ({ startsFocused = false, onPicked }: AppSearchProps) => {
  const { team } = useSession();
  const role = team?.currentTeamRole ?? null;
  const isAdmin = role !== null && hasPermission(role, "site.manage");

  const router = useRouter();
  const fate = useFateClient();
  const { update: updateAppearance } = useAppearance();

  const store = useCombobox({ onDropdownOpen: () => store.selectFirstOption() });
  const { targetRef } = store;

  const [query, setQuery] = useState("");
  const words = query.trim();
  const list = findSearchedList(router.path);

  const remote = useRemoteSearch({
    query: words,
    scope: null,
    sources: getSources(role, isAdmin),
    search: async (...asked) => await searchSource(fate, ...asked),
  });

  // An answer to what was typed before is no answer: Enter would open a file that doesn't match.
  const answers = remote.loading ? [] : remote.groups;
  const resultsOf = (source: typeof FILES_SOURCE) =>
    answers.flatMap(({ source: { id }, response }) =>
      id === source.id && response.status === "ok" ? response.results : [],
    );
  const files = resultsOf(FILES_SOURCE);
  const people = resultsOf(ADMIN_SOURCE);
  const places = words === "" ? [] : rankBySearch(getPlaces(role), words, ({ title }) => title);
  const themes = words === "" ? [] : rankBySearch(THEMES, words, ({ title }) => `${title} mode`);

  const sections = [
    ...groupResults(files),
    { label: "Go to", items: places },
    ...groupResults(people),
    { label: "Theme", items: themes },
  ].filter(({ items }) => items.length > 0);

  const onOptionSubmit = (id: string) => {
    const theme = themes.find((item) => item.id === id);
    const item = [...files, ...people, ...places].find((option) => option.id === id);

    if (theme) {
      updateAppearance({ mode: theme.mode });
    }

    if (item) {
      void router.visit(toHref(item.href));
    }

    if (id === ALL_FILES) {
      void router.visit(toHref(formatSearchPath(words)));
    }

    if (id === THIS_LIST && list) {
      void router.visit(toHref(formatListSearchPath(list, words, router.query)));
    }

    setQuery("");
    store.closeDropdown();
    targetRef.current?.blur();
    onPicked?.();
  };

  useHotkeys("mod+k", () => targetRef.current?.focus(), {
    preventDefault: true,
    enableOnFormTags: true,
    enableOnContentEditable: true,
  });

  useEffect(() => {
    if (startsFocused) {
      targetRef.current?.focus();
    }
  }, [startsFocused, targetRef]);

  return (
    <SearchBox
      store={store}
      label="Search"
      placeholder={isAdmin ? "Search files, people and settings" : "Search files and settings"}
      query={query}
      onQueryChange={(next) => {
        setQuery(next);
        store.openDropdown();
      }}
      onScopeChange={() => {}}
      chips={[]}
      onOptionSubmit={onOptionSubmit}
      resultsKey={sections.flatMap(({ items }) => items.map(({ id }) => id)).join("|")}
      dropdownHidden={words === ""}
    >
      <SearchHighlight query={words}>
        {list && (
          <SearchOption value={THIS_LIST}>
            <ResultRow
              icon={<Mark color="gray" icon={MagnifyingGlassIcon} />}
              title={`Search ${list.name} for “${words}”`}
              subtitle={list.hint}
            />
          </SearchOption>
        )}

        {remote.loading && (
          <Box p="xs">
            <SkeletonRows columns={1} count={3} avatar={28} lines={[180, 120]} spacing="sm" />
          </Box>
        )}

        {files.length > 1 && (
          <SearchOption value={ALL_FILES}>
            <ResultRow
              icon={<Mark color="gray" icon={MagnifyingGlassIcon} />}
              title={`Show every file for “${words}”`}
            />
          </SearchOption>
        )}

        {sections.map(({ label, items }) => (
          <SearchGroup key={label} label={label}>
            {items.map((item) => (
              <ResultOption key={item.id} {...item} />
            ))}
          </SearchGroup>
        ))}

        {remote.failed && sections.length > 0 && (
          <Text size="xs" c="dimmed" p="xs">
            Part of the search failed, so some results may be missing.
          </Text>
        )}

        {!remote.loading && sections.length === 0 && (!list || remote.failed) && (
          <SearchEmpty>
            {remote.failed ? "The search didn’t work. Try again." : `Nothing matches “${words}”`}
          </SearchEmpty>
        )}
      </SearchHighlight>
    </SearchBox>
  );
};

const ALL_FILES = "all-files";

/** Searches the list that's open. It's first, so Enter picks it. */
const THIS_LIST = "this-list";

type ResultOptionProps = Pick<SearchResult, "id" | "title" | "subtitle" | "icon" | "color"> &
  Partial<Pick<SearchResult, "href" | "status">>;

const ResultOption = ({ id, title, subtitle, icon, color, href, status }: ResultOptionProps) => {
  const row = (
    <ResultRow
      icon={<Mark color={color} icon={icon} />}
      title={title}
      subtitle={subtitle}
      label={
        status && (
          <Badge tone={status.tone} size="xs">
            {status.label}
          </Badge>
        )
      }
    />
  );

  return (
    <SearchOption value={id}>
      {href ? (
        <a href={href} tabIndex={-1} className={classes.link} onClick={onLinkClick}>
          {row}
        </a>
      ) : (
        row
      )}
    </SearchOption>
  );
};

/** A plain click is the option's to answer. One with a modifier key is the browser's, for a new tab. */
const onLinkClick = (event: MouseEvent) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    event.stopPropagation();
    return;
  }

  event.preventDefault();
};

const getSources = (role: TeamMemberRole | null, isAdmin: boolean) => {
  if (role === null) {
    return [];
  }

  return isAdmin ? [FILES_SOURCE, ADMIN_SOURCE] : [FILES_SOURCE];
};

const groupResults = (results: ReadonlyArray<SearchResult>) =>
  [...new Set(results.map(({ group }) => group))].map((label) => ({
    label,
    items: results.filter(({ group }) => group === label),
  }));

type Place = {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  icon: Icon;
  color: MarkColor;
};

const getPlaces = (role: TeamMemberRole | null): Array<Place> => [
  ...getVisibleTools(role).map(({ name, description, href, icon, color }) => ({
    id: href,
    title: name,
    subtitle: description,
    href,
    icon,
    color,
  })),
  ...getAppPlaces(role).map(({ name, href, icon }) => ({
    id: href,
    title: name,
    href,
    icon,
    color: "gray" as const,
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
