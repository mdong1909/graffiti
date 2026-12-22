import type { ComboboxStore, TextInputProps } from "@mantine/core";
import { Combobox, Modal, TextInput, useCombobox } from "@mantine/core";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import * as React from "react";

import { cn } from "../lib/utils";
import { useHideOthers } from "./use-hide-others";

import classes from "./search-list.module.css";

type SearchListProps = {
  query: string;
  onQueryChange: (query: string) => void;
  /** An option was picked, by click or Enter: its `value`. */
  onOptionSubmit: (value: string) => void;
  /** The input's accessible name. */
  label: string;
  placeholder?: string;
  /** `sm` in a popover, `lg` as a dialog's search. */
  size?: "sm" | "lg";
  /** Off for a short list with nothing to type: the list itself takes the arrow keys and Enter. */
  searchable?: boolean;
  /**
   * Escape in the input. The input marks itself as an inner layer, so the popover or dialog around it leaves
   * the key alone and this closes it instead.
   */
  onEscape?: () => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  /** The options are re-selected from the top whenever this or the query changes. */
  resultsKey?: string;
  rightSection?: React.ReactNode;
  inputProps?: Omit<
    TextInputProps,
    "value" | "onChange" | "onKeyDown" | "placeholder" | "size" | "leftSection" | "rightSection"
  > & { "data-testid"?: string };
  /** Between the input and the options, such as category chips. */
  header?: React.ReactNode;
  /** Under the options, outside the part that scrolls. */
  footer?: React.ReactNode;
  className?: string;
  listClassName?: string;
  /** `SearchOption`s, in `SearchGroup`s, and a `SearchEmpty`. */
  children: React.ReactNode;
};

/**
 * A search box with its options listed under it all the time, as gravity's search box lays out in a dialog:
 * typing narrows the options (the caller filters them), the arrow keys move through them and Enter picks one.
 * Holds nothing but the combobox: the caller keeps the query and what's picked.
 */
export const SearchList = ({
  query,
  onQueryChange,
  onOptionSubmit,
  label,
  placeholder,
  size = "sm",
  searchable = true,
  onEscape,
  onKeyDown,
  resultsKey = "",
  rightSection,
  inputProps,
  header,
  footer,
  className,
  listClassName,
  children,
}: SearchListProps) => {
  // Always open, so the arrow keys and Enter reach the options.
  const store = useCombobox({ opened: true });

  useSelectFirstOption(store, query, resultsKey);

  const onEventsKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape" && onEscape && !event.nativeEvent.isComposing) {
      event.preventDefault();
      onEscape();
    }
  };

  const options = <Combobox.Options className={classes.options}>{children}</Combobox.Options>;

  return (
    <Combobox store={store} onOptionSubmit={onOptionSubmit}>
      <div className={cn(classes.root, className)} data-size={size}>
        {searchable && (
          <Combobox.EventsTarget>
            <TextInput
              {...inputProps}
              size={size === "lg" ? "md" : "sm"}
              variant="unstyled"
              aria-label={label}
              placeholder={placeholder}
              classNames={{ root: classes.search, input: classes.input, section: classes.section }}
              leftSection={<MagnifyingGlassIcon size={size === "lg" ? 18 : 16} aria-hidden />}
              leftSectionPointerEvents="none"
              rightSection={rightSection}
              value={query}
              onChange={(event) => onQueryChange(event.currentTarget.value)}
              onKeyDown={(event: React.KeyboardEvent<HTMLInputElement>) => {
                onEventsKeyDown(event);
                onKeyDown?.(event);
              }}
            />
          </Combobox.EventsTarget>
        )}

        {header}

        {searchable ? (
          <div className={cn(classes.list, listClassName)}>{options}</div>
        ) : (
          <Combobox.EventsTarget withAriaAttributes={false}>
            <div
              className={cn(classes.list, listClassName)}
              tabIndex={0}
              aria-label={label}
              data-autofocus
              onKeyDown={onEventsKeyDown}
            >
              {options}
            </div>
          </Combobox.EventsTarget>
        )}

        {footer}
      </div>
    </Combobox>
  );
};

type SearchOptionProps = React.ComponentPropsWithoutRef<typeof Combobox.Option> & {
  /** On for a picked option in a list that keeps several. */
  checked?: boolean;
};

/** One option: a row the arrow keys select with a quiet highlight, so dimmed text stays readable. */
export const SearchOption = ({ className, checked, ...props }: SearchOptionProps) => (
  <Combobox.Option
    className={cn(classes.option, className)}
    data-checked={checked || undefined}
    aria-selected={checked ?? props.active}
    {...props}
  />
);

type SearchGroupProps = React.ComponentPropsWithoutRef<typeof Combobox.Group> & {
  labelClassName?: string;
};

/** Options under a quiet heading. */
export const SearchGroup = ({ className, labelClassName, ...props }: SearchGroupProps) => (
  <Combobox.Group
    classNames={{
      group: cn(classes.group, className),
      groupLabel: cn(classes.groupLabel, labelClassName),
    }}
    {...props}
  />
);

/** What the list says when there's nothing to show. */
export const SearchEmpty = ({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof Combobox.Empty>) => (
  <Combobox.Empty className={cn(classes.empty, className)} {...props} />
);

type SearchDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The dialog's accessible name. */
  label: string;
  className?: string;
  overlayClassName?: string;
  /** A `SearchList` with `size="lg"`, mounted only while the dialog is open, so it starts afresh each time. */
  children: React.ReactNode;
};

/** A search in a dialog near the top of the page, as gravity's ⌘K search shows. */
export const SearchDialog = ({
  open,
  onOpenChange,
  label,
  className,
  overlayClassName,
  children,
}: SearchDialogProps) => {
  const [contentNode, setContentNode] = React.useState<HTMLDivElement | null>(null);

  useHideOthers(contentNode, open);

  return (
    <Modal.Root
      opened={open}
      onClose={() => onOpenChange(false)}
      size="lg"
      yOffset="12vh"
      zIndex={1000}
    >
      <Modal.Overlay className={overlayClassName} />
      <Modal.Content
        ref={setContentNode}
        aria-label={label}
        className={cn(classes.dialog, className)}
      >
        <Modal.Body p={0} className={classes.dialogBody}>
          {open && children}
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  );
};

// The options are new on each search, so the first is selected again, or the picked one while nothing is typed.
const useSelectFirstOption = (store: ComboboxStore, query: string, resultsKey: string) => {
  const { selectActiveOption, selectFirstOption } = store;

  React.useEffect(() => {
    if (query.trim() === "") {
      selectActiveOption();
      return;
    }

    selectFirstOption();
  }, [query, resultsKey, selectActiveOption, selectFirstOption]);
};
