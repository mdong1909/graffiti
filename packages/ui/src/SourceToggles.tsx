import "@mantine/core/styles/Toolbar.layer.css";
import {
  ACCENT_CLASS,
  accentStyle,
  BRAND_COLOR,
  toolColorVars,
} from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { Button, Toolbar, Tooltip } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";

import classes from "./SourceToggles.module.css";

/** One source a list can show, as its lines draw it. */
export type SourceToggleOption = {
  value: string;
  label: string;
  icon: Icon;
  color: ToolColor | "gray";
  /** Options with the same group sit together, set apart from the next. */
  group?: string | undefined;
};

/**
 * Which sources a list shows, after its `ScopeSwitch`: each source's mark in its color, grouped,
 * with its name as a tooltip, the same marks the list's lines carry. With none picked the list
 * shows everything, so the row reads as its legend; picking some tints those and dims the rest,
 * with Show all after (`showAll={false}` while the list is empty and its empty state offers the
 * same). Pass only the sources the list can show right now, so every mark works;
 * never a mark that can't be pressed. For a long list of facets (repositories, languages), use
 * `ListFilters`.
 *
 * It's Mantine's `Toolbar`, one `ToggleGroup` per group, so the row is one Tab stop and the arrow
 * keys move between marks. `SourceToggles.module.css` only takes off the toolbar's frame and
 * tints each mark in its source's color.
 */
export function SourceToggles({
  label,
  options,
  value,
  onChange,
  showAll = true,
}: {
  /** What the options are, for screen readers ("Sources", "Kinds"). */
  label: string;
  options: ReadonlyArray<SourceToggleOption>;
  /** What's picked; empty for all. */
  value: ReadonlyArray<string>;
  onChange: (value: Array<string>) => void;
  /** Offer Show all once some are picked: false where the list's empty state has the button. */
  showAll?: boolean | undefined;
}) {
  const picked = value.filter((each) => options.some((option) => option.value === each));
  // Each group's ToggleGroup holds every pick, so a toggle in one keeps the others; the result
  // goes back in the options' order.
  const change = (next: Array<string>) =>
    onChange(options.map((each) => each.value).filter((each) => next.includes(each)));
  return (
    <div className={classes.toggles}>
      <Toolbar
        aria-label={label}
        withBorder={false}
        classNames={{ root: classes.toolbar, group: classes.group, toggle: classes.toggle }}
      >
        {groupsOf(options).map(({ group, items }) => (
          <Toolbar.ToggleGroup key={group} type="multiple" value={picked} onChange={change}>
            {items.map((option) => (
              <Tooltip key={option.value} label={option.label} withArrow>
                <Toolbar.ToggleItem
                  value={option.value}
                  className={ACCENT_CLASS}
                  style={{
                    ...toolColorVars(option.color),
                    ...accentStyle(option.color ?? BRAND_COLOR),
                  }}
                  aria-label={option.label}
                  data-dimmed={
                    picked.length > 0 && !picked.includes(option.value) ? true : undefined
                  }
                >
                  <option.icon size={16} weight="bold" />
                </Toolbar.ToggleItem>
              </Tooltip>
            ))}
          </Toolbar.ToggleGroup>
        ))}
      </Toolbar>
      {showAll && picked.length > 0 && (
        <Button size="compact-sm" variant="subtle" color="gray" onClick={() => onChange([])}>
          Show all
        </Button>
      )}
    </div>
  );
}

/** `options` by group, in the order each group first appears. */
function groupsOf(
  options: ReadonlyArray<SourceToggleOption>,
): Array<{ group: string; items: Array<SourceToggleOption> }> {
  const groups: Array<{ group: string; items: Array<SourceToggleOption> }> = [];
  for (const option of options) {
    const group = option.group ?? "";
    const existing = groups.find((each) => each.group === group);
    if (existing) {
      existing.items.push(option);
    } else {
      groups.push({ group, items: [option] });
    }
  }
  return groups;
}
