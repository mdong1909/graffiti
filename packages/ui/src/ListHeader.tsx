import { ActionIcon, Button, SegmentedControl, Tooltip } from "@mantine/core";
import { FunnelSimpleIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ComponentProps, ReactNode } from "react";

import { AppLink } from "./AppLink.tsx";
import { CountBadge } from "./CountBadge.tsx";
import { FilterChips, FilterPanel, appliedFilters, filterButtonName } from "./ListFilters.tsx";
import type { ListFilterGroup } from "./ListFilters.tsx";

import classes from "./ListHeader.module.css";

/** One of the views a list switches between: Open or Closed, the Inbox or its archive. */
export interface ListHeaderView<View extends string = string> {
  value: View;
  label: string;
  icon: Icon;
  /** How many things in it are news (unread, or not looked at yet), never how many it holds. */
  count?: number | undefined;
  /** What's counted, read out after the number: "unread". */
  countLabel?: string | undefined;
  tone?: "neutral" | "warning" | undefined;
}

/** What the filter button opens. */
export interface ListHeaderFilter {
  /** Its button and its panel: "Filter feedback". */
  title: string;
  choices: ReadonlyArray<ListFilterGroup>;
  /** Puts every choice back as the list starts, in one change. */
  onClear: () => void;
}

/**
 * The header of a list column (a `SplitView`'s `listTop`): its views on the left with their news
 * counts, one filter button on the right, and a chip under them for everything that's
 * applied. The filter panel holds whose, which kinds and sources, and the order; it stays open
 * while someone picks, applies each pick at once, and is a sheet on a phone. A chip's × removes
 * it, and the rest of it opens the panel. With nothing applied the header is one row, so lists
 * start at the same height everywhere. On a phone, search is beside the filter button; on
 * anything wider the app's header already has it, narrowed to this list's things.
 */
export function ListHeader<View extends string>({
  views,
  view,
  onView,
  viewsLabel,
  search,
  filter,
  actions,
}: {
  views: ReadonlyArray<ListHeaderView<View>>;
  view: View;
  onView: (view: View) => void;
  /** What the views are, for screen readers. */
  viewsLabel: string;
  /** The app's search page for this list's things, linked only on a phone, whose header has no search. */
  search?: { label: string; href: string } | undefined;
  filter?: ListHeaderFilter | undefined;
  /** Icon buttons for the whole list, at the end: Mark all read. */
  actions?: ReactNode | undefined;
}) {
  const [open, setOpen] = useState(false);
  const applied = filter ? appliedFilters(filter.choices) : [];
  return (
    <div className={classes.root}>
      <div className={classes.row}>
        <SegmentedControl
          size="xs"
          aria-label={viewsLabel}
          value={view}
          onChange={onView}
          data={views.map(({ value, label, icon: ViewIcon, count = 0, countLabel, tone }) => ({
            value,
            label: (
              <span className={classes.view}>
                <ViewIcon size={14} aria-hidden />
                {label}
                <CountBadge size="xs" count={count} tone={tone} label={countLabel} />
              </span>
            ),
          }))}
        />
        <div className={classes.end}>
          {search && (
            <ActionIcon
              component={AppLink}
              href={search.href}
              variant="subtle"
              color="gray"
              aria-label={search.label}
              className={classes.search}
            >
              <MagnifyingGlassIcon size={18} />
            </ActionIcon>
          )}
          {filter && (
            <FilterPanel
              {...filter}
              applied={applied.length}
              opened={open}
              onOpened={setOpen}
              target={
                <FilterButton
                  title={filter.title}
                  applied={applied.length}
                  opened={open}
                  onClick={() => setOpen(!open)}
                />
              }
            />
          )}
          {actions}
        </div>
      </div>
      {filter && (
        <FilterChips applied={applied} onOpen={() => setOpen(true)} onClear={filter.onClear} />
      )}
    </div>
  );
}

/**
 * The funnel, with how many filters are applied once any are. The panel's popover gives it its
 * ref and `aria-*` attributes, which the tooltip around the button would otherwise take.
 */
function FilterButton({
  title,
  applied,
  opened,
  ...props
}: {
  title: string;
  applied: number;
  opened: boolean;
} & Pick<ComponentProps<"button">, "ref" | "onClick">) {
  return (
    <Tooltip label={title} disabled={opened}>
      {applied > 0 ? (
        <Button
          size="compact-sm"
          variant="light"
          leftSection={<FunnelSimpleIcon size={16} />}
          aria-label={filterButtonName(title, applied)}
          {...props}
        >
          {applied}
        </Button>
      ) : (
        <ActionIcon
          variant="subtle"
          color="gray"
          aria-label={filterButtonName(title, applied)}
          {...props}
        >
          <FunnelSimpleIcon size={18} />
        </ActionIcon>
      )}
    </Tooltip>
  );
}
