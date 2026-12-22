import { matchesSearch } from "@graffiti/ui/lib/search-match";
import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import { Popover, PopoverContent, PopoverTrigger } from "@graffiti/ui/primitives/popover";
import {
  SearchEmpty,
  SearchGroup,
  SearchList,
  SearchOption,
} from "@graffiti/ui/primitives/search-list";
import { Separator } from "@graffiti/ui/primitives/separator";
import { Group } from "@mantine/core";
import { CaretDownIcon, CheckIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useState } from "react";

import classes from "./filter-pill.module.css";

export type FilterPillOption = {
  value: string;
  label: ReactNode;
  trailing?: string;
  /** What the search matches besides a string label. */
  keywords?: Array<string>;
};

type FilterPillCommonProps = {
  icon: Icon;
  label: ReactNode;
  options: Array<FilterPillOption>;
  enableSearch?: boolean;
  searchPlaceholder?: string;
  loading?: boolean;
  /** Whether the selection can be removed. Defaults to true. */
  clearable?: boolean;
  testId?: string;
};

type FilterPillSingleProps = FilterPillCommonProps & {
  multiple?: false;
  value: string | null;
  onChange: (value: string | null) => void;
  selectedLabel?: ReactNode;
};

type FilterPillMultipleProps = FilterPillCommonProps & {
  multiple: true;
  value: Array<string>;
  onChange: (value: Array<string>) => void;
};

export type FilterPillProps = FilterPillSingleProps | FilterPillMultipleProps;

/**
 * A faceted filter pill.
 *
 * Renders as a dashed "add a filter" pill at rest, and shows the current
 * selection inline once a value is picked. Selecting the active option
 * again (or the Clear row) removes it.
 *
 * Single select by default, closing on pick. When `multiple` is set the
 * popover stays open for toggling, and the trigger shows the first two
 * selections followed by a "+N more" chip.
 */
export const FilterPill = (props: FilterPillProps) => {
  const {
    icon: Icon,
    label,
    options,
    enableSearch,
    searchPlaceholder,
    loading,
    clearable = true,
    testId,
  } = props;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selectedValues = props.multiple ? props.value : props.value === null ? [] : [props.value];

  const selectedOptions = selectedValues
    .map((value) => options.find((option) => option.value === value))
    .filter((option): option is FilterPillOption => option !== undefined);

  const hasSelection = selectedOptions.length > 0;
  const extraCount = selectedOptions.length - 2;

  const shownOptions = options.filter((option) =>
    matchesSearch(query, [
      typeof option.label === "string" ? option.label : null,
      ...(option.keywords ?? []),
    ]),
  );

  const onOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);

    if (!isOpen) {
      setQuery("");
    }
  };

  const onClear = () => {
    if (props.multiple) {
      props.onChange([]);
    } else {
      props.onChange(null);
    }

    onOpenChange(false);
  };

  const onSelect = (nextValue: string) => {
    if (nextValue === CLEAR_VALUE) {
      onClear();
      return;
    }

    if (props.multiple) {
      const newValues = selectedValues.includes(nextValue)
        ? selectedValues.filter((value) => value !== nextValue)
        : [...selectedValues, nextValue];

      props.onChange(newValues);
      return;
    }

    props.onChange(nextValue === props.value && clearable ? null : nextValue);
    onOpenChange(false);
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={loading}
          className={classes.trigger}
          data-has-selection={hasSelection || undefined}
          data-testid={testId}
        >
          <Icon size={16} className={classes.icon} />
          {label}

          {hasSelection && (
            <>
              <Separator orientation="vertical" className={classes.divider} />

              {props.multiple ? (
                <Group component="span" gap={4} wrap="nowrap">
                  {selectedOptions.slice(0, 2).map((option) => (
                    <Badge key={option.value} variant="neutral" size="small">
                      {option.label}
                    </Badge>
                  ))}

                  {extraCount > 0 && (
                    <Badge variant="neutral" size="small">
                      +{extraCount} more
                    </Badge>
                  )}
                </Group>
              ) : (
                <span className={classes.selected}>
                  {props.selectedLabel ?? selectedOptions[0].label}
                </span>
              )}
            </>
          )}

          <CaretDownIcon size={16} className={classes.chevron} />
        </Button>
      </PopoverTrigger>

      <PopoverContent className={classes.content} align="start">
        <SearchList
          label={searchPlaceholder ?? "Search options"}
          placeholder={searchPlaceholder}
          searchable={Boolean(enableSearch)}
          query={query}
          onQueryChange={setQuery}
          onOptionSubmit={onSelect}
          onEscape={() => onOpenChange(false)}
        >
          {shownOptions.length === 0 && <SearchEmpty>No results found.</SearchEmpty>}

          {shownOptions.map((option) => (
            <SearchOption
              key={option.value}
              value={option.value}
              checked={selectedValues.includes(option.value)}
              active={selectedValues.includes(option.value)}
            >
              <CheckIcon size={16} className={classes.check} />

              {option.label}

              {option.trailing !== undefined && (
                <span className={classes.trailing}>{option.trailing}</span>
              )}
            </SearchOption>
          ))}

          {hasSelection && clearable && (
            <SearchGroup className={classes.clearGroup}>
              <SearchOption value={CLEAR_VALUE} className={classes.clear}>
                Clear
              </SearchOption>
            </SearchGroup>
          )}
        </SearchList>
      </PopoverContent>
    </Popover>
  );
};

const CLEAR_VALUE = "__clear__";
