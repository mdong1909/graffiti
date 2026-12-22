import { CheckIcon, CloseButton, Combobox, InputBase, Loader, Popover } from '@mantine/core';
import * as React from 'react';

import { cn } from '../lib/utils';
import { stopEscapeAtDropdown } from './combobox';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from './command';
import classes from './multi-select-combobox.module.css';

type OptionValue = string | number | boolean | null;

type ComboBoxOption<T = OptionValue> = {
  label: string;
  value: T;
  disabled?: boolean;
};

type MultiSelectComboboxProps<T = OptionValue> = {
  emptySelectionPlaceholder?: React.ReactElement | string;
  enableClearAllButton?: boolean;
  enableSearch?: boolean;
  className?: string;
  contentClassName?: string;
  loading?: boolean;
  inputPlaceholder?: string;
  onChange: (_values: Array<T>) => void;
  options: Array<ComboBoxOption<T>>;
  selectedValues: Array<T>;
  testId?: string;
};

/**
 * Multi select combo box component which supports:
 *
 * - Label/value pairs
 * - Loading state
 * - Clear all button
 */
export function MultiSelectCombobox<T = OptionValue>({
  emptySelectionPlaceholder = 'Select values...',
  enableClearAllButton,
  enableSearch = true,
  className,
  contentClassName,
  inputPlaceholder,
  loading,
  onChange,
  options,
  selectedValues,
  testId,
}: MultiSelectComboboxProps<T>) {
  const [open, setOpen] = React.useState(false);

  const handleSelect = (selectedOption: T) => {
    let newSelectedOptions = [...selectedValues, selectedOption];

    if (selectedValues.includes(selectedOption)) {
      newSelectedOptions = selectedValues.filter((v) => v !== selectedOption);
    }

    onChange(newSelectedOptions);
  };

  const selectedOptions = React.useMemo(() => {
    return selectedValues.map((value): ComboBoxOption<T> => {
      const foundOption = options.find((option) => option.value === value);

      if (foundOption) {
        return foundOption;
      }

      let label = '';

      if (typeof value === 'string' || typeof value === 'number') {
        label = value.toString();
      }

      return {
        label,
        value,
      };
    });
  }, [selectedValues, options]);

  const buttonLabel = React.useMemo(() => {
    if (loading) {
      return '';
    }

    if (selectedOptions.length === 0) {
      return emptySelectionPlaceholder;
    }

    return selectedOptions.map((option) => option.label).join(', ');
  }, [selectedOptions, emptySelectionPlaceholder, loading]);

  const showClearButton = enableClearAllButton && selectedValues.length > 0 && !loading;

  return (
    <Popover
      opened={open && !loading}
      onChange={setOpen}
      position="bottom-start"
      width="target"
      zIndex={1001}
      trapFocus={enableSearch}
    >
      <Popover.Target>
        <InputBase
          component="button"
          type="button"
          size="sm"
          pointer
          role="combobox"
          aria-expanded={open}
          className={cn(classes.root, className)}
          classNames={{ input: classes.trigger }}
          disabled={loading}
          data-testid={testId}
          rightSection={
            loading ? (
              <Loader size={14} />
            ) : showClearButton ? (
              <CloseButton
                size="sm"
                aria-label="Clear all"
                onMouseDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  onChange([]);
                }}
              />
            ) : (
              <Combobox.Chevron />
            )
          }
          rightSectionPointerEvents={showClearButton ? 'all' : 'none'}
          onClick={() => setOpen((isOpen) => !isOpen)}
        >
          <span className={cn(classes.value, selectedOptions.length === 0 && classes.placeholder)}>{buttonLabel}</span>
        </InputBase>
      </Popover.Target>

      <Popover.Dropdown className={cn(classes.dropdown, contentClassName)} onKeyDown={stopEscapeAtDropdown}>
        <Command>
          {enableSearch && <CommandInput placeholder={inputPlaceholder} />}
          <CommandEmpty>No value found.</CommandEmpty>
          <CommandGroup>
            {options.map((option, i) => (
              <CommandItem
                key={i}
                data-checked={selectedValues.includes(option.value) || undefined}
                onSelect={() => handleSelect(option.value)}
              >
                <CheckIcon className={classes.check} aria-hidden />
                {option.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </Popover.Dropdown>
    </Popover>
  );
}
