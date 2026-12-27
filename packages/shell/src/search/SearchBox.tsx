import { widenSearchScope } from "@graffiti/shared/shell/search/scope.ts";
import type { SearchFilter, SearchScope } from "@graffiti/shared/shell/search/scope.ts";
import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { CloseButton, Combobox, TextInput, Tooltip, useCombobox } from "@mantine/core";
import type { ComboboxProps, ComboboxStore, PopoverProps, TextInputProps } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect } from "react";
import type { ComponentProps, KeyboardEvent, ReactNode } from "react";

import classes from "./SearchBox.module.css";

/** One chip naming what search is narrowed to, and what removing it leaves. */
export interface SearchScopeChip<Kind extends string = string> {
  label: string;
  icon?: Icon | undefined;
  color?: ToolColor | undefined;
  /** The scope with this chip, and any after it, removed. */
  widened: SearchScope<Kind> | null;
}

/** How a source or a filter's chip looks. */
export interface SearchChipLook {
  label: string;
  icon?: Icon | undefined;
  color?: ToolColor | undefined;
}

/**
 * The usual chips for a scope: its source, then its filter, which wears the source's color. A
 * filter with no source of its own stands alone, with the look `filter` gives it.
 */
export function searchScopeChips<Kind extends string>(
  scope: SearchScope<Kind> | null,
  look: {
    source: (id: string) => SearchChipLook | null;
    filter?: ((filter: SearchFilter<Kind>) => Omit<SearchChipLook, "label"> | null) | undefined;
  },
): Array<SearchScopeChip<Kind>> {
  const source = scope?.source ? look.source(scope.source) : null;
  const filter = scope?.filter ?? null;
  const filterLook = filter && !source ? look.filter?.(filter) : null;
  return [
    ...(source ? [{ ...source, widened: null }] : []),
    ...(filter
      ? [
          {
            label: filter.label,
            icon: filterLook?.icon,
            color: source?.color ?? filterLook?.color,
            widened: widenSearchScope(scope),
          },
        ]
      : []),
  ];
}

/** "Search Wiki…", "Search Salt Documentation…": the placeholder while search is narrowed. */
export function scopedSearchPlaceholder(chips: ReadonlyArray<SearchScopeChip>): string | null {
  const last = chips.at(-1);
  return last ? `Search ${last.label}…` : null;
}

/** What removing chip `at` searches, by name: everything, or all of the chip before it. */
function widenedName(chips: ReadonlyArray<SearchScopeChip>, at: number): string {
  const before = chips[at - 1];
  return before ? `all of ${before.label}` : "everything";
}

/**
 * Search closes when the input loses focus, which a press anywhere else does. Mantine's own
 * outside-press check counts only the input and the dropdown as inside, so a press on a chip
 * beside the input would close search though focus stays in the box. Combobox passes this on to
 * its Popover, though its props type leaves it out.
 */
const BLUR_CLOSES: Pick<PopoverProps, "closeOnClickOutside"> = { closeOnClickOutside: false };

export interface SearchBoxProps<Kind extends string = string> {
  query: string;
  onQueryChange: (query: string) => void;
  /**
   * @deprecated Unused: `chips` carry the scope. Kept so apps that pass it still compile; delete
   * once none do.
   */
  scope?: SearchScope<Kind> | null | undefined;
  onScopeChange: (scope: SearchScope<Kind> | null) => void;
  /** What the scope shows as, widest first (`searchScopeChips`). */
  chips: ReadonlyArray<SearchScopeChip<Kind>>;
  /** An option was picked, by click or Enter: its `value`. */
  onOptionSubmit: (value: string) => void;
  /** The input's accessible name. */
  label: string;
  /** While nothing narrows search. */
  placeholder: string;
  /**
   * `dropdown` opens the options under the box while it has focus, as a header's search does;
   * `inline` lists them under it all the time, as in a ⌘K modal.
   */
  layout?: "dropdown" | "inline" | undefined;
  size?: "small" | "large" | undefined;
  /** Makes the box's state the caller's, to open, select, or read it. */
  store?: ComboboxStore | undefined;
  /** The options are re-selected from the top whenever this or the query changes. */
  resultsKey?: string | undefined;
  /**
   * Shown at the right while the box is empty, such as the keys that put the cursor in it
   * (`ShortcutHint`).
   */
  rightSection?: ReactNode | undefined;
  /** Passed to the input; its handlers run after the box's own. */
  inputProps?:
    | Omit<
        TextInputProps,
        "value" | "onChange" | "size" | "leftSection" | "rightSection" | "classNames"
      >
    | undefined;
  /** Classes for the input's parts, beside the box's own. */
  classNames?:
    | { wrapper?: string | undefined; input?: string | undefined; section?: string | undefined }
    | undefined;
  /** Passed to Mantine's Combobox, in the `dropdown` layout. */
  dropdownProps?: Omit<ComboboxProps, "store" | "onOptionSubmit" | "children"> | undefined;
  /** Keeps the dropdown closed while there's nothing to list. */
  dropdownHidden?: boolean | undefined;
  /** Off while the options move in two dimensions (a grid of tiles) and the caller moves them. */
  keyboardNavigation?: boolean | undefined;
  /** The options: `SearchOption`s, in `SearchGroup`s, and a `SearchEmpty`. */
  children: ReactNode;
}

/**
 * A search box that can be narrowed, shown as chips before what's typed: Backspace in an empty
 * box removes the last, and a chip's × removes it and any after it. Its options are the app's;
 * the box moves through them with the arrow keys and picks one with Enter.
 */
export function SearchBox<Kind extends string>({
  query,
  onQueryChange,
  onScopeChange,
  chips,
  onOptionSubmit,
  label,
  placeholder,
  layout = "dropdown",
  size = "small",
  store: given,
  resultsKey = "",
  rightSection,
  inputProps = {},
  classNames = {},
  dropdownProps,
  dropdownHidden = false,
  keyboardNavigation = true,
  children,
}: SearchBoxProps<Kind>) {
  const inline = layout === "inline";
  const own = useCombobox({
    // Always open inline, so the arrow keys and Enter reach the options.
    ...(inline && { opened: true }),
    onDropdownOpen: () => own.selectFirstOption(),
  });
  const store = given ?? own;
  const { selectFirstOption, targetRef } = store;
  const large = size === "large";
  const { ref: chipsRef, width: chipsWidth } = useElementSize();
  const narrowed = chips.length > 0;
  // The server, and the browser until it has measured them, can't know how wide the chips are,
  // so the text would start under them: it stays hidden until then.
  const unmeasured = narrowed && chipsWidth === 0;

  useEffect(() => {
    selectFirstOption();
  }, [query, resultsKey, selectFirstOption]);

  // Mantine keeps the selected option by its place in the list, which options added above it move:
  // Enter opens the one that shows as selected.
  useLayoutEffect(() => {
    const options = [...document.querySelectorAll(`#${store.listId} [data-combobox-option]`)];
    const at = options.findIndex((option) => option.hasAttribute("data-combobox-selected"));

    if (at !== -1) {
      store.updateSelectedOptionIndex(at);
    }
  });

  const widen = () => onScopeChange(chips.at(-1)?.widened ?? null);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    if (event.key === "Escape" && !inline) {
      input.blur();
    } else if (
      event.key === "Backspace" &&
      narrowed &&
      input.selectionStart === 0 &&
      input.selectionEnd === 0
    ) {
      event.preventDefault();
      widen();
    }
    inputProps.onKeyDown?.(event);
  };

  const icon = <MagnifyingGlassIcon size={large ? 20 : 15} />;
  const input = (
    <TextInput
      {...inputProps}
      classNames={{
        ...classNames,
        wrapper: [classes.box, classNames.wrapper].filter(Boolean).join(" "),
        section: [
          narrowed && (large ? classes.chipsSectionLarge : classes.chipsSection),
          classNames.section,
        ]
          .filter(Boolean)
          .join(" "),
      }}
      size={large ? "md" : "xs"}
      radius={large ? "lg" : "md"}
      aria-label={label}
      placeholder={scopedSearchPlaceholder(chips) ?? placeholder}
      data-chips-unmeasured={unmeasured || undefined}
      value={query}
      onChange={(event) => {
        onQueryChange(event.currentTarget.value);
      }}
      onFocus={(event) => {
        inputProps.onFocus?.(event);
        if (!inline) {
          store.openDropdown();
        }
      }}
      onBlur={(event) => {
        inputProps.onBlur?.(event);
        if (!inline) {
          store.closeDropdown();
        }
      }}
      onKeyDown={onKeyDown}
      leftSection={
        narrowed ? (
          <span
            ref={chipsRef}
            className={classes.chips}
            // Keeps focus in the box, so removing a chip doesn't close search.
            onMouseDown={(event) => event.preventDefault()}
          >
            {icon}
            {chips.map((chip, at) => (
              <Tooltip
                key={`${at}:${chip.label}`}
                label={`Search ${widenedName(chips, at)}${at === chips.length - 1 ? " (Backspace)" : ""}`}
              >
                <button
                  type="button"
                  className={classes.chip}
                  style={toolColorVars(chip.color)}
                  onClick={() => onScopeChange(chip.widened)}
                  tabIndex={-1}
                  aria-label={`Searching ${chip.label} only. Search ${widenedName(chips, at)}`}
                >
                  {chip.icon && <chip.icon size={14} />}
                  <span className={classes.chipLabel}>{chip.label}</span>
                  <XIcon size={10} weight="bold" className={classes.chipX} />
                </button>
              </Tooltip>
            ))}
          </span>
        ) : (
          icon
        )
      }
      leftSectionWidth={narrowed ? Math.ceil(chipsWidth) + (large ? 26 : 18) : undefined}
      leftSectionPointerEvents={narrowed ? "all" : "none"}
      rightSectionWidth={large ? 64 : 56}
      rightSectionPointerEvents={query ? "all" : "none"}
      rightSection={
        query ? (
          <CloseButton
            size="sm"
            aria-label="Clear search"
            onClick={() => {
              onQueryChange("");
              targetRef.current?.focus();
            }}
          />
        ) : (
          rightSection
        )
      }
    />
  );

  const hint = !query.trim() && narrowed && (
    <Combobox.Empty>
      {`Type to search ${chips.at(-1)?.label}. Backspace searches ${widenedName(chips, chips.length - 1)}.`}
    </Combobox.Empty>
  );

  if (inline) {
    return (
      <Combobox store={store} onOptionSubmit={(value) => onOptionSubmit(value)}>
        <Combobox.EventsTarget withKeyboardNavigation={keyboardNavigation}>
          {input}
        </Combobox.EventsTarget>
        <div className={classes.list}>
          <Combobox.Options>
            {hint}
            {children}
          </Combobox.Options>
        </div>
      </Combobox>
    );
  }

  return (
    <Combobox
      store={store}
      radius="lg"
      shadow="md"
      offset={6}
      dropdownPadding={6}
      // Always open downwards and never taller than the space below the input, so a long list
      // scrolls inside the dropdown instead of stretching the page.
      middlewares={{ flip: false, shift: true, size: { padding: 12 } }}
      width="target"
      {...BLUR_CLOSES}
      {...dropdownProps}
      onOptionSubmit={(value) => onOptionSubmit(value)}
    >
      <Combobox.Target withExpandedAttribute withKeyboardNavigation={keyboardNavigation}>
        {input}
      </Combobox.Target>
      <Combobox.Dropdown className={classes.dropdown} hidden={dropdownHidden && !hint}>
        <Combobox.Options>
          {hint}
          {children}
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
}

/** One option: a row the arrow keys select with a quiet highlight, so dimmed text stays readable. */
export function SearchOption({ className, ...props }: ComponentProps<typeof Combobox.Option>) {
  return (
    <Combobox.Option {...props} className={[classes.option, className].filter(Boolean).join(" ")} />
  );
}

/** Options under a heading. */
export const SearchGroup = Combobox.Group;

/** What the box says when there's nothing to list. */
export const SearchEmpty = Combobox.Empty;
