import { filterMenuGroups, inOrder, sameValues } from "@graffiti/shared/filterOptions.ts";
import type { FilterMenuOption } from "@graffiti/shared/filterOptions.ts";
import {
  Button,
  Checkbox,
  Group,
  Pill,
  Stack,
  Text,
  TextInput,
  UnstyledButton,
} from "@mantine/core";
import { CaretDownIcon, FunnelSimpleIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";

import { CountBadge } from "./CountBadge.tsx";
import { PopoverPanel } from "./PopoverPanel.tsx";

import classes from "./FilterMenu.module.css";

export type { FilterMenuOption } from "@graffiti/shared/filterOptions.ts";

/** Past this many options the menu gets a search box. */
const SEARCH_AFTER = 10;

/**
 * Picks any number of `options`, or all of them (an empty `value`), for a list's filter: a
 * button saying how many are picked, opening a menu of checkboxes grouped by `group`, with Only
 * beside each and a way back to all; a sheet on phones. What's picked follows the button as
 * chips that remove it, siblings of the button, so put it in a `ToolHomeToolbar`, which spaces
 * and wraps them with the page's other controls. Checkboxes change only the menu until it
 * closes, then `onChange` gets the result once, so a page that navigates on a change loads once;
 * Only and All apply at once.
 *
 * @deprecated Use `ListFilters`, or `ListHeader` in a list column.
 */
export function FilterMenu({
  label,
  icon: FilterIcon = FunnelSimpleIcon,
  allLabel,
  searchPlaceholder,
  options,
  value,
  onChange,
}: {
  /** What the options are, as the button names them when some are picked ("Sources"). */
  label: string;
  /** What the options are, for a toolbar with more than one menu. A funnel by default. */
  icon?: Icon | undefined;
  /** The button and the way back when none are picked ("All sources"). */
  allLabel: string;
  /** The search box's placeholder, once there are enough options for one ("Find a source"). */
  searchPlaceholder: string;
  options: ReadonlyArray<FilterMenuOption>;
  /** What's picked; empty for all. */
  value: ReadonlyArray<string>;
  onChange: (value: Array<string>) => void;
}) {
  const [opened, setOpened] = useState(false);
  const [draft, setDraft] = useState<ReadonlyArray<string>>(value);
  const [query, setQuery] = useState("");
  const picked = options.filter((option) => value.includes(option.value));

  const open = () => {
    setDraft(value);
    setQuery("");
    setOpened(true);
  };
  const close = () => {
    setOpened(false);
    if (!sameValues(draft, value)) {
      onChange(inOrder(options, draft));
    }
  };
  const apply = (next: Array<string>) => {
    setOpened(false);
    if (!sameValues(next, value)) {
      onChange(next);
    }
  };

  const button = (
    <Button
      variant="default"
      size="sm"
      leftSection={<FilterIcon size={14} />}
      rightSection={<CaretDownIcon size={12} />}
      aria-haspopup="dialog"
      aria-expanded={opened}
      onClick={() => (opened ? close() : open())}
    >
      {value.length === 0 ? (
        allLabel
      ) : (
        <Group component="span" gap={6} wrap="nowrap">
          {label}
          <CountBadge count={value.length} label="picked" />
        </Group>
      )}
    </Button>
  );
  const list = (
    <OptionList
      options={options}
      draft={draft}
      query={query}
      searchPlaceholder={searchPlaceholder}
      onQuery={setQuery}
      onToggle={(option) =>
        setDraft((current) =>
          current.includes(option)
            ? current.filter((each) => each !== option)
            : [...current, option],
        )
      }
      onOnly={(option) => apply([option])}
    />
  );
  const picking = draft.length === 0 ? "Showing all" : `${draft.length} selected`;

  return (
    <>
      <PopoverPanel
        label={label}
        opened={opened}
        onChange={(next) => (next ? open() : close())}
        position="bottom-start"
        trapFocus
        target={button}
        footer={{ label: allLabel, onClick: () => apply([]), end: picking }}
      >
        {list}
      </PopoverPanel>
      {picked.map((option) => (
        <Pill
          key={option.value}
          size="md"
          fz="sm"
          withRemoveButton
          className={classes.chip}
          removeButtonProps={{ "aria-label": `Remove ${option.label}` }}
          onRemove={() => onChange(value.filter((each) => each !== option.value))}
        >
          <span className={classes.chipLabel}>
            {option.icon}
            {option.label}
          </span>
        </Pill>
      ))}
    </>
  );
}

function OptionList({
  options,
  draft,
  query,
  searchPlaceholder,
  onQuery,
  onToggle,
  onOnly,
}: {
  options: ReadonlyArray<FilterMenuOption>;
  draft: ReadonlyArray<string>;
  query: string;
  searchPlaceholder: string;
  onQuery: (query: string) => void;
  onToggle: (value: string) => void;
  onOnly: (value: string) => void;
}) {
  const needle = query.trim().toLowerCase();
  const shown = options.filter((option) => option.label.toLowerCase().includes(needle));
  return (
    <Stack gap={4}>
      {options.length > SEARCH_AFTER && (
        <TextInput
          size="xs"
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          leftSection={<MagnifyingGlassIcon size={12} />}
          value={query}
          onChange={(event) => onQuery(event.currentTarget.value)}
          data-autofocus
        />
      )}
      <div className={classes.list}>
        {filterMenuGroups(shown).map(({ group, items }) => (
          <div key={group ?? ""} role="group" aria-label={group ?? undefined}>
            {group && (
              <Text size="xs" c="dimmed" fw={500} className={classes.group}>
                {group}
              </Text>
            )}
            {items.map((option) => (
              <div
                key={option.value}
                className={classes.row}
                data-unavailable={option.unavailable ? true : undefined}
              >
                <Checkbox
                  size="xs"
                  checked={!option.unavailable && draft.includes(option.value)}
                  disabled={Boolean(option.unavailable)}
                  onChange={() => onToggle(option.value)}
                  classNames={{ body: classes.checkbox, labelWrapper: classes.labelWrapper }}
                  label={
                    <span className={classes.label}>
                      {option.icon}
                      <span>{option.label}</span>
                      {option.unavailable && (
                        <span className={classes.unavailable}>{option.unavailable}</span>
                      )}
                    </span>
                  }
                />
                {!option.unavailable && (
                  <UnstyledButton
                    className={classes.only}
                    aria-label={`Only ${option.label}`}
                    onClick={() => onOnly(option.value)}
                  >
                    Only
                  </UnstyledButton>
                )}
              </div>
            ))}
          </div>
        ))}
        {shown.length === 0 && (
          <Text size="sm" c="dimmed" px={8} py={6}>
            No matches
          </Text>
        )}
      </div>
    </Stack>
  );
}
