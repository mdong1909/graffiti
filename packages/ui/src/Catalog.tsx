import { tintText } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { Button, NavLink, Text, TextInput } from "@mantine/core";
import { MagnifyingGlassIcon, SquaresFourIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import { AnchorHeading } from "./AnchorHeading.tsx";
import { EmptyNote } from "./EmptyNote.tsx";
import { Mark } from "./Mark.tsx";
import { SideColumnLayout } from "./SideColumnLayout.tsx";

import classes from "./Catalog.module.css";

/** One of a catalog's categories: what the rail, the phone's chips, and its section show. */
export interface CatalogCategory {
  id: string;
  label: string;
  icon: Icon;
  color: ToolColor;
  /** A line under its section's heading, when the label doesn't say what's in it. */
  description?: string | undefined;
}

/** The rail's value for every category at once. */
const ALL = "all";

/**
 * A page of things to browse and pick from, by category: skills, roles, tools, apps. Categories
 * are a rail beside the page with each one's mark and count, a row of chips on a phone, and a
 * section of cards each under All. Above them sit a search box, the page's own `filters` (a
 * `SegmentedControl` like All / In your projects), and its `actions` at the end (Publish, Add).
 *
 * Each entry is drawn by `renderEntry`, usually a `Tile` with its category's mark, a line saying
 * what it does, and a `footer` of facts (who wrote it, how many use it). An entry with a page of
 * its own links to it (a `DetailPage`); one without passes the tile an `onClick` that opens it in
 * a `Dialog`.
 *
 * Search matches every word typed against `searchText`, and the rail's counts follow it.
 */
export function Catalog<T>({
  noun,
  categories,
  entries,
  categoryOf,
  searchText,
  entryKey,
  renderEntry,
  filters,
  actions,
  allIcon = SquaresFourIcon,
  allColor = "blue",
  cardWidth = 240,
  columns = 3,
  phoneColumns = 1,
  phoneSearch = true,
}: {
  /** What it lists, plural and lowercase: "skills" makes "All skills" and "Search skills". */
  noun: string;
  /** In the order the rail lists them. A category with nothing in it is left out. */
  categories: ReadonlyArray<CatalogCategory>;
  entries: ReadonlyArray<T>;
  /** The `id` of the category an entry is in. */
  categoryOf: (entry: T) => string;
  /** The words search matches: its name, what it does, and who wrote it. */
  searchText: (entry: T) => string;
  entryKey: (entry: T) => string;
  renderEntry: (entry: T) => ReactNode;
  /** Beside the search box: `SegmentedControl`s or a `FilterMenu`, narrowing `entries` first. */
  filters?: ReactNode | undefined;
  /** At the end of the search box's row: the page's buttons. */
  actions?: ReactNode | undefined;
  /** The mark beside All, usually the tool's own icon and color. */
  allIcon?: Icon | undefined;
  allColor?: ToolColor | undefined;
  /** The narrowest a card gets, in pixels, before the grid drops a column. */
  cardWidth?: number | undefined;
  /** The most cards a row holds. */
  columns?: number | undefined;
  /** Cards a row holds when the layout is narrow, as on a phone: two for small tiles. */
  phoneColumns?: number | undefined;
  /** `false` leaves out its search box on phones, for a page whose own search finds these there. */
  phoneSearch?: boolean | undefined;
}) {
  const [shown, setShown] = useState<string>(ALL);
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matching = entries.filter((entry) => {
    const text = searchText(entry).toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const count = (id: string) =>
    id === ALL ? matching.length : matching.filter((entry) => categoryOf(entry) === id).length;
  const listed = categories.filter((category) => count(category.id) > 0);
  const sections = listed.filter((category) => shown === ALL || category.id === shown);
  const choices: ReadonlyArray<CatalogCategory> = [
    { id: ALL, label: `All ${noun}`, icon: allIcon, color: allColor },
    ...listed,
  ];
  const grid: CSSProperties &
    Record<"--catalog-card-width" | "--catalog-columns" | "--catalog-phone-columns", string> = {
    "--catalog-card-width": `${cardWidth}px`,
    "--catalog-columns": String(columns),
    "--catalog-phone-columns": String(phoneColumns),
  };

  return (
    <SideColumnLayout
      sideWidth={210}
      narrow="hide"
      side={
        <nav className={classes.rail} aria-label="Categories">
          {choices.map((category) => (
            <NavLink
              key={category.id}
              label={category.label}
              leftSection={<Mark color={category.color} icon={category.icon} size="xs" />}
              rightSection={
                <Text size="xs" c="dimmed">
                  {count(category.id)}
                </Text>
              }
              active={shown === category.id}
              aria-current={shown === category.id ? "true" : undefined}
              onClick={() => setShown(category.id)}
            />
          ))}
        </nav>
      }
    >
      <div className={classes.main}>
        <div className={classes.toolbar} data-phone-search={phoneSearch}>
          <TextInput
            className={classes.search}
            aria-label={`Search ${noun}`}
            placeholder={`Search ${noun}`}
            leftSection={<MagnifyingGlassIcon size={14} />}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
          {filters}
          {actions && <div className={classes.actions}>{actions}</div>}
        </div>
        <div className={classes.chips} role="group" aria-label="Categories">
          {choices.map((category) => {
            const Glyph = category.icon;
            return (
              <Button
                key={category.id}
                size="compact-sm"
                radius="xl"
                variant={shown === category.id ? "light" : "default"}
                aria-pressed={shown === category.id}
                leftSection={<Glyph size={13} weight="bold" color={tintText(category.color)} />}
                onClick={() => setShown(category.id)}
              >
                {category.id === ALL ? "All" : category.label}
              </Button>
            );
          })}
        </div>
        {sections.map((category) => (
          <CatalogSection
            key={category.id}
            category={category}
            count={count(category.id)}
            style={grid}
          >
            {matching
              .filter((entry) => categoryOf(entry) === category.id)
              .map((entry) => (
                <div key={entryKey(entry)} role="listitem" className={classes.cell}>
                  {renderEntry(entry)}
                </div>
              ))}
          </CatalogSection>
        ))}
        {sections.length === 0 && (
          <EmptyNote icon={MagnifyingGlassIcon}>
            {words.length > 0 ? `No ${noun} match “${query.trim()}”.` : `No ${noun} yet.`}
          </EmptyNote>
        )}
      </div>
    </SideColumnLayout>
  );
}

function CatalogSection({
  category,
  count,
  style,
  children,
}: {
  category: { label: string; icon: Icon; color: ToolColor; description?: string | undefined };
  count: number;
  style: CSSProperties;
  children: ReactNode;
}) {
  return (
    <section className={classes.section} aria-label={category.label}>
      <div className={classes.heading}>
        <Mark color={category.color} icon={category.icon} size="xs" />
        <AnchorHeading order={2} fz="md" fw={650}>
          {category.label}
        </AnchorHeading>
        <Text size="xs" c="dimmed">
          {count}
        </Text>
      </div>
      {category.description && (
        <Text size="xs" c="dimmed" mt={-6}>
          {category.description}
        </Text>
      )}
      <div className={classes.grid} role="list" style={style}>
        {children}
      </div>
    </section>
  );
}
