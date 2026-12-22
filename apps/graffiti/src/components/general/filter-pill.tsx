import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@graffiti/ui/primitives/command';
import { Popover, PopoverContent, PopoverTrigger } from '@graffiti/ui/primitives/popover';
import { Separator } from '@graffiti/ui/primitives/separator';
import { Group } from '@mantine/core';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import type { LucideIcon } from 'lucide-react/dist/lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';

import classes from './filter-pill.module.css';

export type FilterPillOption = {
  value: string;
  label: ReactNode;
  trailing?: string;
};

type FilterPillCommonProps = {
  icon: LucideIcon;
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
  const { icon: Icon, label, options, enableSearch, searchPlaceholder, loading, clearable = true, testId } = props;

  const [open, setOpen] = useState(false);

  const selectedValues = props.multiple ? props.value : props.value === null ? [] : [props.value];

  const selectedOptions = selectedValues
    .map((value) => options.find((option) => option.value === value))
    .filter((option): option is FilterPillOption => option !== undefined);

  const hasSelection = selectedOptions.length > 0;
  const extraCount = selectedOptions.length - 2;

  const onSelect = (nextValue: string) => {
    if (props.multiple) {
      const newValues = selectedValues.includes(nextValue)
        ? selectedValues.filter((value) => value !== nextValue)
        : [...selectedValues, nextValue];

      props.onChange(newValues);
      return;
    }

    props.onChange(nextValue === props.value && clearable ? null : nextValue);
    setOpen(false);
  };

  const onClear = () => {
    if (props.multiple) {
      props.onChange([]);
    } else {
      props.onChange(null);
    }

    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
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
                <span className={classes.selected}>{props.selectedLabel ?? selectedOptions[0].label}</span>
              )}
            </>
          )}

          <ChevronDownIcon size={16} className={classes.chevron} />
        </Button>
      </PopoverTrigger>

      <PopoverContent className={classes.content} align="start">
        <Command>
          {enableSearch && <CommandInput placeholder={searchPlaceholder} />}

          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>

            <CommandGroup>
              {options.map((option) => (
                <CommandItem key={option.value} onSelect={() => onSelect(option.value)}>
                  <CheckIcon
                    size={16}
                    className={classes.check}
                    data-checked={selectedValues.includes(option.value) || undefined}
                  />

                  {option.label}

                  {option.trailing !== undefined && <span className={classes.trailing}>{option.trailing}</span>}
                </CommandItem>
              ))}
            </CommandGroup>

            {hasSelection && clearable && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem className={classes.clear} onSelect={onClear}>
                    Clear
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
