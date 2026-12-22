import { CheckIcon, Combobox as MantineCombobox, InputBase, Popover } from '@mantine/core';
import * as React from 'react';

import { cn } from '../lib/utils';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from './command';
import classes from './combobox.module.css';

type ComboboxProps = {
  className?: string;
  options: Array<string>;
  value: string | null;
  onChange: (_value: string | null) => void;
  triggerPlaceholder?: string;
  placeholder?: string;
  disabled?: boolean;
  testId?: string;
};

const Combobox = ({
  className,
  options,
  value,
  onChange,
  disabled = false,
  triggerPlaceholder,
  placeholder,
  testId,
}: ComboboxProps) => {
  const [open, setOpen] = React.useState(false);

  const onOptionSelected = (newValue: string) => {
    onChange(newValue === value ? null : newValue);
    setOpen(false);
  };

  const placeholderValue = placeholder ?? 'Select an option';

  return (
    <Popover opened={open} onChange={setOpen} position="bottom-start" width="target" zIndex={1001} trapFocus>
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
          disabled={disabled}
          data-testid={testId}
          rightSection={<MantineCombobox.Chevron />}
          rightSectionPointerEvents="none"
          onClick={() => setOpen((isOpen) => !isOpen)}
        >
          <span className={cn(classes.value, !value && classes.placeholder)}>
            {value ? value : triggerPlaceholder || placeholderValue}
          </span>
        </InputBase>
      </Popover.Target>

      <Popover.Dropdown className={classes.dropdown} onKeyDown={stopEscapeAtDropdown}>
        <Command>
          <CommandInput placeholder={value || placeholderValue} />

          <CommandEmpty>No value found.</CommandEmpty>

          <CommandGroup className={classes.options}>
            {options.map((option, index) => (
              <CommandItem key={index} onSelect={() => onOptionSelected(option)}>
                <CheckIcon className={cn(classes.check, option !== value && classes.checkHidden)} aria-hidden />

                {option}
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </Popover.Dropdown>
    </Popover>
  );
};

export { Combobox };

// The dialog closes on a window Escape listener; an open dropdown inside it takes the key first.
export const stopEscapeAtDropdown = (event: React.KeyboardEvent) => {
  if (event.key === 'Escape') {
    event.stopPropagation();
  }
};
