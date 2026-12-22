import { Combobox, useCombobox } from "@mantine/core";
import type React from "react";
import { useEffect } from "react";

import { FLOATING_Z_INDEX } from "../../primitives/floating";
import { Input } from "../../primitives/input";
import { SearchEmpty, SearchOption } from "../../primitives/search-list";

import classes from "./recipient-autocomplete-input.module.css";

export type RecipientAutoCompleteOption = {
  email: string;
  name: string | null;
};

type RecipientAutoCompleteInputProps = {
  type: "email" | "text";
  value: string;
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  options: Array<RecipientAutoCompleteOption>;
  onSelect: (option: RecipientAutoCompleteOption) => void;
  onSearchQueryChange: (query: string) => void;
};

type CombinedProps = RecipientAutoCompleteInputProps &
  Omit<React.InputHTMLAttributes<HTMLInputElement>, keyof RecipientAutoCompleteInputProps>;

export const RecipientAutoCompleteInput = ({
  value,
  placeholder,
  disabled,
  loading,
  onSearchQueryChange,
  onSelect,
  options = [],
  onChange: _onChange,
  onBlur,
  ...props
}: CombinedProps) => {
  const combobox = useCombobox({ onDropdownClose: () => combobox.resetSelectedOption() });

  const { dropdownOpened, selectFirstOption } = combobox;

  const optionsKey = options.map((option) => option.email).join("\n");

  // The first suggestion is selected, so Enter takes it.
  useEffect(() => {
    if (dropdownOpened) {
      selectFirstOption();
    }
  }, [dropdownOpened, optionsKey, selectFirstOption]);

  const onValueChange = (nextValue: string) => {
    if (nextValue.length > 0) {
      combobox.openDropdown();
    } else {
      combobox.closeDropdown();
    }

    onSearchQueryChange(nextValue);
  };

  const onOptionSubmit = (index: string) => {
    const option = options[Number(index)];

    combobox.closeDropdown();

    if (option) {
      onSelect(option);
    }
  };

  return (
    <Combobox
      store={combobox}
      onOptionSubmit={onOptionSubmit}
      position="bottom-start"
      width="target"
      zIndex={FLOATING_Z_INDEX}
    >
      <Combobox.Target>
        <Input
          placeholder={placeholder}
          value={value}
          disabled={disabled}
          onChange={(event) => onValueChange(event.target.value)}
          onBlur={(event) => {
            combobox.closeDropdown();
            onBlur?.(event);
          }}
          {...props}
        />
      </Combobox.Target>

      <Combobox.Dropdown className={classes.content}>
        <Combobox.Options className={classes.options}>
          {options.length === 0 && (
            <SearchEmpty className={classes.empty}>
              {loading ? "Loading suggestions..." : "No suggestions found"}
            </SearchEmpty>
          )}

          {options.map((option, index) => (
            <SearchOption key={`${index}-${option.email}`} value={String(index)}>
              {option.name} ({option.email})
            </SearchOption>
          ))}
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
};
