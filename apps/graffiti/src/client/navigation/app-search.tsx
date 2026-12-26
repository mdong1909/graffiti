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
import { PersonAvatar } from "@graffiti/ui/people/PersonAvatar";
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
import { useState } from "react";
import type { MouseEvent } from "react";
import { useFateClient } from "react-fate";
import { useHotkeys } from "react-hotkeys-hook";

import { useSession } from "~/client/auth/session";
import { toHref } from "~/client/url/href";
import { formatSearchPath } from "~/tools/files/paths";
import { getVisibleTools, isToolLocked } from "~/tools/registry";

import { getSearchedPlaces } from "./app-places";
import { FILES_SOURCE, PEOPLE_SOURCE, searchFiles, searchPeople } from "./search-sources";
import type { SearchResult } from "./search-sources";

import classes from "./app-search.module.css";

/** The one search, in the bar of every signed-in page: the estate's files and people, and the app's pages. */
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
    sources: access === null ? [] : [FILES_SOURCE, PEOPLE_SOURCE],
    search: async ({ id }, asked) => ({
      status: "ok" as const,
      results: await (id === "people" ? searchPeople(fate, asked) : searchFiles(fate, asked)),
    }),
  });

  // An answer to what was typed before is no answer: Enter would open a file that doesn't match.
  const answers = remote.loading ? [] : remote.groups;
  const found = answers.flatMap(({ response }) =>
    response.status === "ok" ? response.results : [],
  );
  const fileCount = answers.reduce(
    (count, { source, response }) =>
      source.id === "files" && response.status === "ok" ? count + response.results.length : count,
    0,
  );
  const places = words === "" ? [] : rankBySearch(getPlaces(team), words, ({ title }) => title);
  const themes = words === "" ? [] : rankBySearch(THEMES, words, ({ title }) => `${title} mode`);

  const sections = [
    ...groupResults(found),
    { label: "Go to", items: places },
    { label: "Theme", items: themes },
  ].filter(({ items }) => items.length > 0);

  const onOptionSubmit = (id: string) => {
    const theme = themes.find((item) => item.id === id);
    const item = [...found, ...places].find((option) => option.id === id);

    if (theme) {
      updateAppearance({ mode: theme.mode });
    }

    if (item) {
      void router.visit(toHref(item.href));
    }

    if (id === ALL_FILES) {
      void router.visit(toHref(formatSearchPath(words)));
    }

    setQuery("");
    store.closeDropdown();
    targetRef.current?.blur();
  };

  useHotkeys("mod+k", () => targetRef.current?.focus(), {
    preventDefault: true,
    enableOnFormTags: true,
    enableOnContentEditable: true,
  });

  return (
    <SearchBox
      store={store}
      label="Search"
      placeholder="Search files, people and settings"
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
        {remote.loading && (
          <Box p="xs">
            <SkeletonRows columns={1} count={3} avatar={28} lines={[180, 120]} spacing="sm" />
          </Box>
        )}

        {fileCount > 1 && (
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

        {!remote.loading && sections.length === 0 && (
          <SearchEmpty>
            {remote.failed ? "The search didn’t work. Try again." : `Nothing matches “${words}”`}
          </SearchEmpty>
        )}
      </SearchHighlight>
    </SearchBox>
  );
};

const ALL_FILES = "all-files";

type ResultOptionProps = Pick<SearchResult, "id" | "title" | "subtitle" | "icon" | "color"> &
  Partial<Pick<SearchResult, "href" | "status" | "person">> &
  Pick<Place, "alpha">;

const ResultOption = ({
  id,
  title,
  subtitle,
  alpha,
  icon,
  color,
  href,
  status,
  person,
}: ResultOptionProps) => {
  const row = (
    <ResultRow
      icon={
        person ? <PersonAvatar person={person} size={28} /> : <Mark color={color} icon={icon} />
      }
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

const groupResults = (results: ReadonlyArray<SearchResult>) =>
  [...new Set(results.map(({ group }) => group))].map((label) => ({
    label,
    items: results.filter(({ group }) => group === label),
  }));

type Place = {
  id: string;
  title: string;
  subtitle?: string;
  alpha?: true;
  href: string;
  icon: Icon;
  color: MarkColor;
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
  })),
  ...getSearchedPlaces(team?.access ?? null).map(({ name, href, icon, color }) => ({
    id: href,
    title: name,
    href,
    icon,
    color,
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
