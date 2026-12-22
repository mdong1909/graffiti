import { CheckIcon, Combobox as MantineCombobox, InputBase, Popover } from "@mantine/core";
import * as React from "react";

import { matchesSearch } from "../lib/search-match";
import { cn } from "../lib/utils";
import { SearchEmpty, SearchList, SearchOption } from "./search-list";

import classes from "./combobox.module.css";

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
  const [query, setQuery] = React.useState("");

  const shownOptions = options.filter((option) => matchesSearch(query, [option]));

  const onOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);

    if (!isOpen) {
      setQuery("");
    }
  };

  const onOptionSelected = (newValue: string) => {
    onChange(newValue === value ? null : newValue);
    onOpenChange(false);
  };

  const placeholderValue = placeholder ?? "Select an option";

  return (
    <Popover
      opened={open}
      onChange={onOpenChange}
      position="bottom-start"
      width="target"
      zIndex={1001}
      trapFocus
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
          disabled={disabled}
          data-testid={testId}
          rightSection={<MantineCombobox.Chevron />}
          rightSectionPointerEvents="none"
          onClick={() => onOpenChange(!open)}
        >
          <span className={cn(classes.value, !value && classes.placeholder)}>
            {value ? value : triggerPlaceholder || placeholderValue}
          </span>
        </InputBase>
      </Popover.Target>

      <Popover.Dropdown className={classes.dropdown} onKeyDown={stopEscapeAtDropdown}>
        <SearchList
          label={placeholderValue}
          placeholder={value || placeholderValue}
          query={query}
          onQueryChange={setQuery}
          onOptionSubmit={onOptionSelected}
          onEscape={() => onOpenChange(false)}
        >
          {shownOptions.length === 0 && <SearchEmpty>No value found.</SearchEmpty>}

          {shownOptions.map((option) => (
            <SearchOption key={option} value={option} active={option === value}>
              <CheckIcon
                className={cn(classes.check, option !== value && classes.checkHidden)}
                aria-hidden
              />

              {option}
            </SearchOption>
          ))}
        </SearchList>
      </Popover.Dropdown>
    </Popover>
  );
};

export { Combobox };

// The dialog closes on a window Escape listener; an open dropdown inside it takes the key first.
export const stopEscapeAtDropdown = (event: React.KeyboardEvent) => {
  if (event.key === "Escape") {
    event.stopPropagation();
  }
};
