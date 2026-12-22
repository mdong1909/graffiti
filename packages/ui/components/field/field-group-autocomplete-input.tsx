import { Popover, PopoverAnchor, PopoverContent } from '@graffiti/ui/primitives/popover';
import { Text } from '@mantine/core';
import { PlusIcon } from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';

import { Command, CommandGroup, CommandItem } from '../../primitives/command';
import { Input } from '../../primitives/input';
import classes from './field.module.css';

const CREATE_GROUP_OPTION_VALUE = '__create_group__';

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
  Omit<React.InputHTMLAttributes<HTMLInputElement>, keyof FieldGroupAutoCompleteInputProps | 'onChange' | 'onBlur'>;

export const FieldGroupAutoCompleteInput = ({
  value,
  placeholder,
  disabled,
  options = [],
  onGroupIdChange,
  onCreateGroup,
  ...props
}: CombinedProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState(value);

  const inputRef = useRef<HTMLInputElement>(null);

  const bypassBlurCommitRef = useRef(false);

  /**
   * The last committed value, so the blur which follows pressing enter does not commit
   * the same value a second time.
   */
  const lastCommittedGroupIdRef = useRef(value);

  // Reflect changes made outside the input, such as the field leaving its group.
  useEffect(() => {
    setSearchQuery(value);
    lastCommittedGroupIdRef.current = value;
  }, [value]);

  const trimmedQuery = searchQuery.trim();

  const filteredOptions = options.filter((option) => option.groupId.toLowerCase().includes(trimmedQuery.toLowerCase()));

  const commit = (groupId: string) => {
    const trimmedGroupId = groupId.trim();

    setIsOpen(false);
    setSearchQuery(trimmedGroupId);

    if (trimmedGroupId === lastCommittedGroupIdRef.current) {
      return;
    }

    lastCommittedGroupIdRef.current = trimmedGroupId;
    onGroupIdChange(trimmedGroupId);
  };

  const handleSearchQueryChange = (nextValue: string) => {
    setSearchQuery(nextValue);
    setIsOpen(true);
  };

  const handleSelectOption = (option: FieldGroupAutoCompleteOption) => {
    commit(option.groupId);
  };

  const handleCreateGroup = () => {
    commit(onCreateGroup());
  };

  const handleBlur = () => {
    if (bypassBlurCommitRef.current) {
      bypassBlurCommitRef.current = false;
      return;
    }

    commit(trimmedQuery);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit(trimmedQuery);
      inputRef.current?.blur();
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      setSearchQuery(value);
      setIsOpen(false);
      bypassBlurCommitRef.current = true;
      inputRef.current?.blur();
    }
  };

  return (
    <Command shouldFilter={false}>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverAnchor asChild>
          <Input
            ref={inputRef}
            placeholder={placeholder}
            value={searchQuery}
            disabled={disabled}
            autoComplete="off"
            onFocus={() => setIsOpen(true)}
            onClick={() => setIsOpen(true)}
            onChange={(e) => handleSearchQueryChange(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            {...props}
          />
        </PopoverAnchor>

        <PopoverContent
          align="start"
          className={classes.autocompletePopover}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
          }}
        >
          <CommandGroup
            className={classes.autocompleteGroup}
            // Keeps the focus in the input. Otherwise pressing on a suggestion would blur the
            // input, which commits the typed query before the suggestion is picked.
            onMouseDown={(event) => event.preventDefault()}
          >
            {filteredOptions.map((option) => (
              <CommandItem
                key={option.groupId}
                value={option.groupId}
                className={classes.autocompleteOption}
                onSelect={() => handleSelectOption(option)}
              >
                <Text span fw={500} size="sm">
                  {option.groupId}
                </Text>
                <Text span c="dimmed" size="xs">
                  {option.itemCount === 1 ? `${option.itemCount} item` : `${option.itemCount} items`}
                </Text>
              </CommandItem>
            ))}

            <CommandItem
              value={CREATE_GROUP_OPTION_VALUE}
              className={classes.autocompleteCreate}
              onSelect={handleCreateGroup}
            >
              <PlusIcon className={classes.autocompleteCreateIcon} size={16} />
              Create Group
            </CommandItem>
          </CommandGroup>
        </PopoverContent>
      </Popover>
    </Command>
  );
};
