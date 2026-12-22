import { Combobox, Text, useCombobox } from "@mantine/core";
import { PlusIcon } from "@phosphor-icons/react";
import type React from "react";
import { useEffect, useRef, useState } from "react";

import { FLOATING_Z_INDEX } from "../../primitives/floating";
import { Input } from "../../primitives/input";
import { SearchOption } from "../../primitives/search-list";

import classes from "./field.module.css";

const CREATE_GROUP_OPTION_VALUE = "__create_group__";

export type FieldGroupAutoCompleteOption = {
  groupId: string;
  itemCount: number;
};

type FieldGroupAutoCompleteInputProps = {
  value: string;
  placeholder?: string;
  disabled?: boolean;

  /**
   * Existing groups which the field is allowed to join.
   */
  options: Array<FieldGroupAutoCompleteOption>;

  /**
   * Called when the user commits a value by selecting a suggestion, pressing enter, or
   * blurring the input. An empty string means the field should leave its group.
   */
  onGroupIdChange: (groupId: string) => void;

  /**
   * Called when the user chooses to create a new group. Must return the new group ID,
   * which is then committed like any other value.
   */
  onCreateGroup: () => string;
};

type CombinedProps = FieldGroupAutoCompleteInputProps &
  Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    keyof FieldGroupAutoCompleteInputProps | "onChange" | "onBlur"
  >;

export const FieldGroupAutoCompleteInput = ({
  value,
  placeholder,
  disabled,
  options = [],
  onGroupIdChange,
  onCreateGroup,
  ...props
}: CombinedProps) => {
  const [searchQuery, setSearchQuery] = useState(value);
  const [previousValue, setPreviousValue] = useState(value);

  // Reflect changes made outside the input, such as the field leaving its group.
  if (value !== previousValue) {
    setPreviousValue(value);
    setSearchQuery(value);
  }

  const combobox = useCombobox({ onDropdownClose: () => combobox.resetSelectedOption() });

  const inputRef = useRef<HTMLInputElement>(null);

  const bypassBlurCommitRef = useRef(false);

  /**
   * The last committed value, so the blur which follows pressing enter does not commit
   * the same value a second time.
   */
  const lastCommittedGroupIdRef = useRef(value);

  useEffect(() => {
    lastCommittedGroupIdRef.current = value;
  }, [value]);

  const trimmedQuery = searchQuery.trim();

  const filteredOptions = options.filter((option) =>
    option.groupId.toLowerCase().includes(trimmedQuery.toLowerCase()),
  );

  const commit = (groupId: string) => {
    const trimmedGroupId = groupId.trim();

    combobox.closeDropdown();
    setSearchQuery(trimmedGroupId);

    if (trimmedGroupId === lastCommittedGroupIdRef.current) {
      return;
    }

    lastCommittedGroupIdRef.current = trimmedGroupId;
    onGroupIdChange(trimmedGroupId);
  };

  const handleSearchQueryChange = (nextValue: string) => {
    setSearchQuery(nextValue);
    combobox.openDropdown();
    combobox.resetSelectedOption();
  };

  const handleOptionSubmit = (optionValue: string) => {
    commit(optionValue === CREATE_GROUP_OPTION_VALUE ? onCreateGroup() : optionValue);
  };

  const handleBlur = () => {
    if (bypassBlurCommitRef.current) {
      bypassBlurCommitRef.current = false;
      return;
    }

    commit(trimmedQuery);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // A suggestion picked with the arrow keys is the combobox's to submit; otherwise Enter commits what's typed.
    if (
      event.key === "Enter" &&
      combobox.dropdownOpened &&
      combobox.getSelectedOptionIndex() !== -1
    ) {
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      commit(trimmedQuery);
      inputRef.current?.blur();
    }

    if (event.key === "Escape") {
      event.preventDefault();
      setSearchQuery(value);
      combobox.closeDropdown();
      bypassBlurCommitRef.current = true;
      inputRef.current?.blur();
    }
  };

  return (
    <Combobox
      store={combobox}
      onOptionSubmit={handleOptionSubmit}
      position="bottom-start"
      width="target"
      zIndex={FLOATING_Z_INDEX}
    >
      <Combobox.Target>
        <Input
          ref={inputRef}
          placeholder={placeholder}
          value={searchQuery}
          disabled={disabled}
          autoComplete="off"
          onFocus={() => combobox.openDropdown()}
          onClick={() => combobox.openDropdown()}
          onChange={(e) => handleSearchQueryChange(e.target.value)}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          {...props}
        />
      </Combobox.Target>

      <Combobox.Dropdown className={classes.autocompleteDropdown}>
        <Combobox.Options className={classes.autocompleteOptions}>
          {filteredOptions.map((option) => (
            <SearchOption
              key={option.groupId}
              value={option.groupId}
              className={classes.autocompleteOption}
            >
              <Text span fw={500} size="sm">
                {option.groupId}
              </Text>
              <Text span c="dimmed" size="xs">
                {option.itemCount === 1 ? `${option.itemCount} item` : `${option.itemCount} items`}
              </Text>
            </SearchOption>
          ))}

          <SearchOption value={CREATE_GROUP_OPTION_VALUE}>
            <PlusIcon size={16} />
            Create Group
          </SearchOption>
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
};
