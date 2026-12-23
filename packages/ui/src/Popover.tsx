import { isElement } from "@graffiti/shared/dom.ts";
import { Popover as MantinePopover } from "@mantine/core";
import type { PopoverProps as MantinePopoverProps } from "@mantine/core";
import { useMergedRef } from "@mantine/hooks";
import {
  createContext,
  isValidElement,
  use,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ComponentProps, MouseEvent, RefObject } from "react";

import { usePopoverEscape } from "./popoverEscape.ts";

export interface PopoverProps extends Omit<MantinePopoverProps, "closeOnEscape"> {
  /**
   * The dropdown's accessible name ("Query syntax", "Add reaction"). Mantine names it after its
   * target, which is often an icon button or an empty anchor, so it would have none.
   */
  label: string;
}

interface PopoverParts {
  label: string;
  opened: boolean;
  dropdownId: string;
  /** Uncontrolled, so the target toggles it, as Mantine's own does. */
  toggle: (() => void) | null;
  target: RefObject<HTMLElement | null>;
  dropdown: RefObject<HTMLDivElement | null>;
}

function focusable(value: unknown): value is HTMLElement {
  return isElement(value) && "focus" in value;
}

const PopoverPartsContext = createContext<PopoverParts | null>(null);

function usePopoverParts(): PopoverParts {
  const parts = use(PopoverPartsContext);
  if (!parts) {
    throw new Error("Popover.Target and Popover.Dropdown go inside Popover.");
  }
  return parts;
}

/**
 * Mantine's `Popover`, with Esc that works wherever focus is while it's the topmost thing open:
 * on its target after a click, inside it, or nowhere, as when a click inside removed what was
 * focused (`usePopoverEscape`). Mantine's own Esc only hears keys pressed inside the dropdown, so
 * it's off. Esc puts focus back on what had it when the popover opened, else on the target, when
 * focus was inside or lost. Every popover is one of these, and the `graffiti/no-mantine-popover`
 * lint rule refuses Mantine's elsewhere.
 *
 * Its dropdown is named by `label`; pass the dropdown an `aria-labelledby` pointing at a heading
 * inside it to use that instead. It works controlled (`opened`, `onChange`) or not.
 */
function PopoverRoot({
  label,
  opened: openedProp,
  defaultOpened = false,
  onChange,
  ...props
}: PopoverProps) {
  const [ownOpened, setOwnOpened] = useState(defaultOpened);
  const controlled = openedProp !== undefined;
  const opened = openedProp ?? ownOpened;
  const setOpened = (next: boolean) => {
    if (!controlled) {
      setOwnOpened(next);
    }
    onChange?.(next);
  };
  const dropdownId = useId();
  const target = useRef<HTMLElement>(null);
  const dropdown = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  // Runs before the dropdown's focus trap moves focus in.
  useLayoutEffect(() => {
    if (opened) {
      const focused = document.activeElement;
      opener.current = focusable(focused) && focused !== document.body ? focused : null;
    }
  }, [opened]);
  usePopoverEscape(
    opened,
    () => {
      const focused = document.activeElement;
      const inside = Boolean(dropdown.current?.contains(focused));
      setOpened(false);
      props.onDismiss?.();
      if (inside || focused === null || focused === document.body) {
        const back = opener.current?.isConnected ? opener.current : inside ? target.current : null;
        back?.focus();
      }
    },
    dropdown,
  );
  const parts: PopoverParts = {
    label,
    opened,
    dropdownId,
    toggle: controlled ? null : () => setOpened(!opened),
    target,
    dropdown,
  };
  return (
    <PopoverPartsContext value={parts}>
      {/* The parts draw the roles: Mantine's name the dropdown after its target, often an icon
          button or an empty anchor, and can't be unset. */}
      <MantinePopover
        {...props}
        opened={opened}
        onChange={setOpened}
        closeOnEscape={false}
        withRoles={false}
      />
    </PopoverPartsContext>
  );
}

function PopoverTarget({ ref, ...props }: ComponentProps<typeof MantinePopover.Target>) {
  const { opened, dropdownId, toggle, target } = usePopoverParts();
  const merged = useMergedRef(target, ref);
  const child = props.children;
  // Mantine only toggles an uncontrolled popover, and this one is always controlled underneath.
  const onClick =
    toggle && isValidElement<{ onClick?: (event: MouseEvent) => void }>(child)
      ? (event: MouseEvent) => {
          toggle();
          child.props.onClick?.(event);
        }
      : undefined;
  return (
    <MantinePopover.Target
      aria-haspopup="dialog"
      aria-expanded={opened}
      {...(opened && { "aria-controls": dropdownId })}
      {...props}
      ref={merged}
      {...(onClick && { onClick })}
    />
  );
}

function PopoverDropdown({ ref, ...props }: ComponentProps<typeof MantinePopover.Dropdown>) {
  const { label, dropdownId, dropdown } = usePopoverParts();
  const merged = useMergedRef(dropdown, ref);
  return (
    <MantinePopover.Dropdown
      id={dropdownId}
      role="dialog"
      tabIndex={-1}
      aria-label={label}
      {...props}
      ref={merged}
    />
  );
}

/** `Popover.Target` is what opens it; `Popover.Dropdown` is what shows. */
export const Popover = Object.assign(PopoverRoot, {
  Target: PopoverTarget,
  Dropdown: PopoverDropdown,
});
