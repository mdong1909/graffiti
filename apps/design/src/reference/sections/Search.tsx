import { useHeldRows } from "@graffiti/client/search/useHeldRows.ts";
import type { SearchScope } from "@graffiti/shared/shell/search/index.ts";
import { GoToOptions } from "@graffiti/shell/search/GoToOptions.tsx";
import type { GoToTarget } from "@graffiti/shell/search/GoToOptions.tsx";
import {
  SearchBox,
  SearchEmpty,
  SearchGroup,
  SearchOption,
  searchScopeChips,
} from "@graffiti/shell/search/SearchBox.tsx";
import type { SearchScopeChip } from "@graffiti/shell/search/SearchBox.tsx";
import { SearchDialog, useOpenSearchDialog } from "@graffiti/shell/search/SearchDialog.tsx";
import { FindBar } from "@graffiti/ui/FindBar";
import { Mark } from "@graffiti/ui/Mark";
import { ResultRow } from "@graffiti/ui/ResultRow";
import { SearchHighlight } from "@graffiti/ui/SearchHighlight";
import { Button, Card, Stack, Text } from "@mantine/core";
import {
  BookOpenTextIcon,
  ChatCircleIcon,
  FolderSimpleIcon,
  MagnifyingGlassIcon,
  TicketIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** A short page to find in, with a part folded away until a match in it is reached. */
function FindDemo() {
  const page = useRef<HTMLDivElement>(null);
  return (
    <Card withBorder padding={0}>
      <Card.Section withBorder inheritPadding py="xs" px="sm">
        <FindBar
          root={page}
          placeholder="Find in this page"
          initialQuery="release"
          note={
            <Text size="xs" c="dimmed">
              Comments aren’t searched.
            </Text>
          }
        />
      </Card.Section>
      <Stack ref={page} gap="xs" p="md">
        <Text size="sm" fw={650}>
          Stalled releases
        </Text>
        <Text size="sm">
          A release moves one step at a time. When a step fails, the release waits for its owner.
        </Text>
        <Text size="sm">Retry the step, or roll the release back to the last good version.</Text>
        <details>
          <summary>
            <Text span size="sm" fw={500}>
              When a retry fails too
            </Text>
          </summary>
          <Text size="sm">Page the team on call, and pause every release behind this one.</Text>
        </details>
      </Stack>
    </Card>
  );
}

type DemoKind = "project";

interface DemoSource {
  id: string;
  label: string;
  icon: Icon;
  color: "blue" | "teal" | "orange";
}

const SOURCES: ReadonlyArray<DemoSource> = [
  { id: "docs", label: "Docs", icon: BookOpenTextIcon, color: "teal" },
  { id: "tickets", label: "Tickets", icon: TicketIcon, color: "orange" },
  { id: "threads", label: "Threads", icon: ChatCircleIcon, color: "blue" },
];

/** Fictional rows, each in one source and one project. */
const ROWS = [
  { source: "docs", project: "rocket", title: "Launch checklist", subtitle: "Rocket docs" },
  { source: "docs", project: "harbor", title: "Deploying Harbor", subtitle: "Harbor docs" },
  { source: "tickets", project: "rocket", title: "Launch window slips a day", subtitle: "RKT-12" },
  { source: "tickets", project: "harbor", title: "Deploy fails on cold start", subtitle: "HBR-4" },
  { source: "threads", project: "rocket", title: "Fix the launch script", subtitle: "Rocket" },
];

const ROCKET = { kind: "project" as const, id: "rocket", label: "Rocket" };

function chipsFor(scope: SearchScope<DemoKind> | null): Array<SearchScopeChip<DemoKind>> {
  return searchScopeChips(scope, {
    source: (id) => SOURCES.find((source) => source.id === id) ?? null,
    filter: () => ({ icon: FolderSimpleIcon, color: "violet" }),
  });
}

/** The rows a scope and query find, grouped by source. */
function found(scope: SearchScope<DemoKind> | null, query: string) {
  const typed = query.trim().toLowerCase();
  return SOURCES.flatMap((source) => {
    const rows = ROWS.filter(
      (row) =>
        row.source === source.id &&
        (!scope?.source || scope.source === source.id) &&
        (!scope?.filter || scope.filter.id === row.project) &&
        row.title.toLowerCase().includes(typed),
    );
    return rows.length > 0 ? [{ source, rows }] : [];
  });
}

/** A search box narrowed to start with, as a page would narrow it. */
function DemoSearch({
  start,
  layout,
  onPick,
}: {
  start: SearchScope<DemoKind> | null;
  layout: "dropdown" | "inline";
  /** After a row is picked, like closing the dialog it's in. */
  onPick?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState(start);
  const groups = found(scope, query);
  return (
    <SearchBox
      layout={layout}
      label="Search the demo"
      placeholder="Search everything…"
      query={query}
      onQueryChange={setQuery}
      scope={scope}
      onScopeChange={setScope}
      chips={chipsFor(scope)}
      onOptionSubmit={() => {
        setQuery("");
        onPick?.();
      }}
      dropdownProps={{ withinPortal: false }}
      dropdownHidden={!query.trim()}
    >
      <SearchHighlight query={query}>
        {groups.map(({ source, rows }) => (
          <SearchGroup key={source.id} label={source.label}>
            {rows.map((row) => (
              <SearchOption key={row.title} value={row.title}>
                <ResultRow
                  icon={
                    <Mark color={source.color}>
                      <source.icon size={16} />
                    </Mark>
                  }
                  title={row.title}
                  subtitle={row.subtitle}
                />
              </SearchOption>
            ))}
          </SearchGroup>
        ))}
      </SearchHighlight>
      {query.trim() && groups.length === 0 && (
        <SearchEmpty>{`No results for “${query.trim()}”.`}</SearchEmpty>
      )}
    </SearchBox>
  );
}

/**
 * What a typed key names in the demo, as `resolveReferences` would give it: a ticket, with the
 * page it opens.
 */
function demoGoTo(query: string): Array<GoToTarget> {
  const key = /^[A-Z]+-[1-9]\d*$/.exec(query.trim())?.[0];
  return key
    ? [
        {
          key: `ticket:${key}`,
          label: key,
          subtitle: "Ticket",
          href: `/tickets/${key}`,
          external: false,
          icon: (
            <Mark color="gray">
              <TicketIcon size={16} />
            </Mark>
          ),
        },
      ]
    : [];
}

/** A box with a key typed, its Go to row first. */
function DemoGoTo() {
  const [query, setQuery] = useState("DEMO-12");
  return (
    <SearchBox
      layout="inline"
      label="Search the demo"
      placeholder="Type a key, like DEMO-12"
      query={query}
      onQueryChange={setQuery}
      onScopeChange={() => {}}
      chips={[]}
      onOptionSubmit={() => setQuery("")}
    >
      <GoToOptions targets={demoGoTo(query)} />
      {query.trim() && (
        <SearchOption value="all">
          <ResultRow
            icon={
              <Mark color="gray">
                <MagnifyingGlassIcon size={16} />
              </Mark>
            }
            title={`See all results for “${query.trim()}”`}
          />
        </SearchOption>
      )}
    </SearchBox>
  );
}

const LATE_MS = 1500;

/** Pages at once and tickets a moment later, ranked above them, as a header's search answers. */
function DemoLateRows() {
  const [query, setQuery] = useState("launch");
  const [answered, setAnswered] = useState("");
  const typed = query.trim();

  useEffect(() => {
    const timer = setTimeout(() => setAnswered(typed), LATE_MS);
    return () => clearTimeout(timer);
  }, [typed]);

  const { rows, rankedKey, holdForKeys, listProps } = useHeldRows(
    typed === ""
      ? []
      : [
          ...(answered === typed
            ? [
                { key: "RKT-12", title: `Ticket about “${typed}”` },
                { key: "RKT-15", title: `Another about “${typed}”` },
              ]
            : []),
          { key: "Page 1", title: `Page about “${typed}”` },
          { key: "Page 2", title: `Another page about “${typed}”` },
        ],
    typed,
  );

  return (
    <SearchBox
      layout="inline"
      label="Search with late rows"
      placeholder="Type, then press the down arrow"
      query={query}
      onQueryChange={setQuery}
      onScopeChange={() => {}}
      chips={[]}
      resultsKey={rankedKey}
      onOptionSubmit={() => setQuery("")}
      inputProps={{
        onKeyDown: ({ key }) => {
          if (key === "ArrowDown" || key === "ArrowUp") {
            holdForKeys();
          }
        },
      }}
    >
      <div {...listProps}>
        {rows.map(({ key, title }) => (
          <SearchOption key={key} value={key}>
            <ResultRow
              icon={
                <Mark color={key.startsWith("Page") ? "gray" : "orange"}>
                  {key.startsWith("Page") ? (
                    <BookOpenTextIcon size={16} />
                  ) : (
                    <TicketIcon size={16} />
                  )}
                </Mark>
              }
              title={title}
              subtitle={key}
            />
          </SearchOption>
        ))}
      </div>
    </SearchBox>
  );
}

/** The sidebar's Go to anything, as a plain button, opening the dialog around it. */
function OpenDemoDialog() {
  return (
    <Button
      variant="default"
      leftSection={<MagnifyingGlassIcon size={14} />}
      onClick={useOpenSearchDialog()}
    >
      Go to anything
    </Button>
  );
}

/** Search that a page narrows, shown as chips. */
export function SearchSection() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Search"
        description="A search box a page can narrow to what it’s about, from @graffiti/shell/index.ts. The rows here are fictional."
        entries={[
          "SearchBox",
          "SearchDialog",
          "GoToOptions",
          "ResultRow",
          "searchScopeChips",
          "useRemoteSearch",
          "useHeldRows",
        ]}
      />

      <Entry
        name="SearchBox"
        from="@graffiti/shell/search/SearchBox.tsx"
        imports='import { SearchBox, SearchOption, SearchGroup, SearchEmpty } from "@graffiti/shell/search/SearchBox.tsx";'
        purpose="A search box whose scope shows as chips before the text: Backspace in an empty box widens it a step, and a chip’s × removes it. The app renders the options and decides what picking one does."
        props={[
          ["layout", "dropdown for a header’s box, inline for a ⌘K modal"],
          ["scope and onScopeChange", "what search is narrowed to; start it from the page’s"],
          ["chips", "from searchScopeChips"],
          ["resultsKey", "the rows’ keys, when they arrive after the query"],
          ["store", "useCombobox({ opened: true }) inline, to drive it from outside"],
        ]}
        insteadOf="a TextInput with a Popover and keyboard handling of its own"
      >
        <Variant label="Narrowed to a source, then a project inside it">
          <DemoSearch layout="dropdown" start={{ source: "docs", filter: ROCKET }} />
        </Variant>
        <Variant label="Inline, narrowed to a project across every source">
          <Card withBorder padding={0} radius="lg">
            <DemoSearch layout="inline" start={{ source: null, filter: ROCKET }} />
          </Card>
        </Variant>
      </Entry>

      <Entry
        name="GoToOptions"
        from="@graffiti/shell/search/GoToOptions.tsx"
        imports='import { GoToOptions } from "@graffiti/shell/search/GoToOptions.tsx";'
        purpose="Rows for what the whole query names, a key, a handle, or a link, first among the options so Enter goes straight to it. Each reads as it’s typed, says where it goes and what it is, and wears its mark. resolveReferences from @graffiti/shared/markdown/references.ts gives the targets."
        props={[["targets", "resolveReferences’ answer, each with the app’s mark as icon"]]}
        insteadOf="search results that happen to match a key"
      >
        <Variant label="A key typed into an inline box">
          <Card withBorder padding={0} radius="lg">
            <DemoGoTo />
          </Card>
        </Variant>
      </Entry>

      <Entry
        name="SearchDialog"
        from="@graffiti/shell/search/SearchDialog.tsx"
        imports='import { GO_TO_ANYTHING, SearchDialog, useOpenSearchDialog } from "@graffiti/shell/search/SearchDialog.tsx";'
        purpose="Search in a dialog, for an app with no search box in its header. It wraps the app; ⌘K opens and closes it anywhere, and anything under it that calls useOpenSearchDialog opens it, like the sidebar’s Go to anything. The app passes the same search its header would show, inline, mounted only while open; going to another page closes it."
        props={[
          ["search", "(close) => the app’s SearchBox, layout inline; null turns it off"],
          ["shortcut", "GO_TO_ANYTHING (⌘K) unless the app declares its own; null for none"],
          ["label", "the dialog’s accessible name, Go to anything by default"],
        ]}
        insteadOf="a Modal and a ⌘K listener of the app’s own"
      >
        <Variant label="Opened from a button; this demo leaves ⌘K to the header’s search">
          <SearchDialog
            shortcut={null}
            search={(close) => <DemoSearch layout="inline" start={null} onPick={close} />}
          >
            <OpenDemoDialog />
          </SearchDialog>
        </Variant>
      </Entry>

      <Entry
        name="ResultRow"
        from="@graffiti/ui/ResultRow"
        purpose="One result in a list someone searches or picks from, with the words of the nearest SearchHighlight marked. In a dropdown its option draws the hover; on a page of results, give it href (or onClick) and the row is the link, padded and lit on hover, so no page wraps it in another."
        props={[
          ["icon", "a 28px Mark or avatar"],
          ["title, subtitle", "marked where they match"],
          ["label, action", "what it is, or something to do, at its end"],
          ["href, onClick", "on a page: the row is the link or button"],
        ]}
        insteadOf="a link of the page’s own with padding and hover around the row"
      >
        <Variant label="On a page of results">
          <SearchHighlight query="rocket">
            <ResultRow
              href="/ui/search"
              icon={<Mark color="cyan" icon={MagnifyingGlassIcon} />}
              title="Rocket launch checklist"
              subtitle="Example space"
              label="Wiki page"
            />
            <ResultRow
              href="/ui/search"
              icon={<Mark color="gray" icon={MagnifyingGlassIcon} />}
              title="Search everything for “rocket”"
            />
          </SearchHighlight>
        </Variant>
      </Entry>

      <Entry
        name="searchScopeChips"
        from="@graffiti/shell/search/SearchBox.tsx"
        purpose="The chips for a scope: its source, then its filter in the source’s color. A filter with no source of its own stands alone with the look you give it. Each chip says what removing it leaves."
        props={[
          ["source", "the label, icon, and color of a source by id"],
          ["filter", "the icon and color of a filter with no source"],
        ]}
      >
        <Variant label="A filter alone">
          <DemoSearch layout="dropdown" start={{ source: null, filter: ROCKET }} />
        </Variant>
      </Entry>

      <Entry
        name="useRemoteSearch"
        from="@graffiti/shell/search/useRemoteSearch.ts"
        purpose="Asks every source a scope searches, each on its own, so results show as they arrive. You say how to ask one: a route on the Worker, or a laptop the app reaches. Graffiti’s header search uses it."
        props={[
          ["sources", "every source, in display order, with the filter kinds each takes"],
          ["search", "(source, query, filter, signal) → a promise of its response"],
          ["failed", "in what it returns: a source didn’t answer, so say results may be missing"],
        ]}
      />

      <Entry
        name="useHeldRows"
        from="@graffiti/client/search/useHeldRows.ts"
        purpose="Keeps rows still while someone is about to pick one. While the pointer is in the list, or a row was chosen with the arrow keys, rows that come late go below; otherwise they take their ranked place. SearchBox keeps the chosen row chosen either way. Graffiti’s header search uses it."
        props={[
          ["ranked, search", "the rows best first, each with a key, and the words they’re for"],
          ["rankedKey", "in what it returns: SearchBox’s resultsKey"],
          ["holdForKeys", "called when an arrow key is pressed in the box"],
          ["listProps", "for the element around the rows"],
        ]}
        insteadOf="rows that jump as answers arrive"
      >
        <Variant label="Tickets come 1.5 seconds after typing: press the down arrow before they do, or don’t">
          <Card withBorder padding={0} radius="lg">
            <DemoLateRows />
          </Card>
        </Variant>
      </Entry>

      <Entry
        name="FindBar"
        from="@graffiti/ui/FindBar"
        purpose="Find in a part of the page, from ⌘F. Every match is highlighted without touching the page’s markup; Enter and Shift+Enter go to the next and previous, opening a folded part, and Esc closes it."
        props={[
          ["root", "a ref to what it finds in, outside the bar"],
          ["placeholder", "what it finds in, as the field says it"],
          ["initialQuery", "opens it at once on these words"],
          ["note", "under the field, what it doesn’t look in"],
          ["onOpened", "called as it opens and closes, for a page that draws more to find then"],
        ]}
      >
        <FindDemo />
      </Entry>
    </Stack>
  );
}
