import { Popover, PopoverAnchor, PopoverContent } from '@graffiti/ui/primitives/popover';

import type React from 'react';
import { useRef, useState } from 'react';

import { Command, CommandGroup, CommandItem } from '../../primitives/command';
import { Input } from '../../primitives/input';
import classes from './recipient-autocomplete-input.module.css';

export type RecipientAutoCompleteOption = {
  email: string;
  name: string | null;
};

type RecipientAutoCompleteInputProps = {
  type: 'email' | 'text';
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
  ...props
}: CombinedProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  const onValueChange = (value: string) => {
    setIsOpen(!!value.length);
    onSearchQueryChange(value);
  };

  const handleSelectItem = (option: RecipientAutoCompleteOption) => {
    setIsOpen(false);
    onSelect(option);
  };

  return (
    <Command>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverAnchor asChild>
          <Input
            ref={inputRef}
            placeholder={placeholder}
            value={value}
            disabled={disabled}
            onChange={(e) => onValueChange(e.target.value)}
            {...props}
          />
        </PopoverAnchor>

        <PopoverContent
          align="start"
          className={classes.content}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
          }}
        >
          {/* Not using <CommandEmpty /> here due to some weird behaviour */}
          {options.length === 0 && (
            <div className={classes.empty}>{loading ? <>Loading suggestions...</> : <>No suggestions found</>}</div>
          )}

          {options.length > 0 && (
            <CommandGroup className={classes.group}>
              {options.map((option, index) => (
                <CommandItem
                  key={`${index}-${option.email}`}
                  value={`${option.email}`}
                  className={classes.item}
                  onSelect={() => handleSelectItem(option)}
                >
                  {option.name} ({option.email})
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </PopoverContent>
      </Popover>
    </Command>
  );
};
