import { Popover as MantinePopover } from "@mantine/core";
import { useMergedRef, useUncontrolled } from "@mantine/hooks";
import * as React from "react";

import { cn } from "../lib/utils";
import type { FloatingPlacement } from "./floating";
import {
  FLOATING_Z_INDEX,
  getRadixMiddlewares,
  isInLayerAbove,
  toFloatingPosition,
  useContentZIndex,
  useDismissOnOutside,
  usePlacement,
  useReportPlacement,
} from "./floating";
import { Slot } from "./slot";

import classes from "./floating.module.css";

type PopoverContextValue = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  setPlacement: (placement: FloatingPlacement) => void;
  triggerRef: React.RefObject<HTMLElement | null>;
};

const PopoverContext = React.createContext<PopoverContextValue | null>(null);

type PopoverProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
};

const Popover = ({ open, defaultOpen, onOpenChange, children }: PopoverProps) => {
  const [isOpen, setIsOpen] = useUncontrolled({
    value: open,
    defaultValue: defaultOpen,
    finalValue: false,
    onChange: onOpenChange,
  });

  const [placement, setPlacement] = usePlacement();

  const triggerRef = React.useRef<HTMLElement | null>(null);

  const value = React.useMemo(
    () => ({ isOpen, setIsOpen, setPlacement, triggerRef }),
    [isOpen, setIsOpen, setPlacement],
  );

  return (
    <PopoverContext.Provider value={value}>
      <MantinePopover
        opened={isOpen}
        onChange={setIsOpen}
        position={toFloatingPosition(placement, "bottom")}
        offset={placement.sideOffset ?? 4}
        middlewares={getRadixMiddlewares(placement)}
        withRoles={false}
        closeOnClickOutside={false}
        closeOnEscape={false}
        zIndex={FLOATING_Z_INDEX}
      >
        {children}
      </MantinePopover>
    </PopoverContext.Provider>
  );
};

type PopoverTriggerProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
};

const PopoverTrigger = React.forwardRef<HTMLButtonElement, PopoverTriggerProps>(
  ({ asChild = false, onClick, ...props }, ref) => {
    const { isOpen, setIsOpen, triggerRef } = usePopoverContext();

    const mergedRef = useMergedRef(ref, triggerRef);

    const Component = asChild ? Slot : "button";

    return (
      <MantinePopover.Target>
        <Component
          ref={mergedRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          data-state={isOpen ? "open" : "closed"}
          // Escape here closes the popover, not a dialog it sits in (see `Dialog`).
          data-mantine-stop-propagation={isOpen || undefined}
          {...props}
          onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
            onClick?.(event);

            if (!event.defaultPrevented) {
              setIsOpen(!isOpen);
            }
          }}
        />
      </MantinePopover.Target>
    );
  },
);

PopoverTrigger.displayName = "PopoverTrigger";

type PopoverAnchorProps = React.HTMLAttributes<HTMLDivElement> & {
  asChild?: boolean;
};

/** Positions the popover against something other than its trigger, such as the input it suggests for. */
const PopoverAnchor = React.forwardRef<HTMLDivElement, PopoverAnchorProps>(
  ({ asChild = false, ...props }, ref) => {
    const { isOpen } = usePopoverContext();

    const Component = asChild ? Slot : "div";

    return (
      <MantinePopover.Target>
        <Component ref={ref} data-mantine-stop-propagation={isOpen || undefined} {...props} />
      </MantinePopover.Target>
    );
  },
);

PopoverAnchor.displayName = "PopoverAnchor";

type PopoverContentProps = React.HTMLAttributes<HTMLDivElement> &
  FloatingPlacement & {
    /** Call `preventDefault()` to leave the focus where it is when the popover opens. */
    onOpenAutoFocus?: (event: Event) => void;
    /** Call `preventDefault()` to stay open after a press or focus outside. */
    onInteractOutside?: (event: Event) => void;
  };

const PopoverContent = React.forwardRef<HTMLDivElement, PopoverContentProps>(
  (
    {
      className,
      side,
      align = "center",
      sideOffset = 4,
      collisionPadding,
      onOpenAutoFocus,
      onInteractOutside,
      children,
      ...props
    },
    ref,
  ) => {
    const { isOpen, setIsOpen, setPlacement, triggerRef } = usePopoverContext();

    useReportPlacement(setPlacement, { side, align, sideOffset, collisionPadding });

    const [panel, setPanel] = React.useState<HTMLDivElement | null>(null);

    const [zIndexRef, zIndex] = useContentZIndex();

    const panelRef = useMergedRef<HTMLDivElement>(ref, zIndexRef, setPanel);

    const onOpenAutoFocusRef = React.useRef(onOpenAutoFocus);

    onOpenAutoFocusRef.current = onOpenAutoFocus;

    useDismissOnOutside({
      isOpen,
      isFocusOutsideDismissing: true,
      getOwnNodes: () => [triggerRef.current, panel],
      onInteractOutside,
      onDismiss: () => setIsOpen(false),
    });

    // Capture phase, so a select open inside the popover still marks its input when this runs.
    React.useEffect(() => {
      if (!isOpen) {
        return;
      }

      const onKeyDown = (event: KeyboardEvent) => {
        // A dialog that took this Escape first has already closed by now, since React flushes between listeners.
        if (
          event.key !== "Escape" ||
          event.isComposing ||
          event.defaultPrevented ||
          !(event.target instanceof Element)
        ) {
          return;
        }

        const ownNodes = [triggerRef.current, panel].filter(
          (node): node is HTMLElement => node !== null,
        );

        const stopper = event.target.closest('[data-mantine-stop-propagation="true"]');

        if (
          isInLayerAbove(event.target, ownNodes) ||
          (stopper && panel?.contains(stopper)) ||
          isBehindOpenModal(ownNodes)
        ) {
          return;
        }

        event.preventDefault();
        setIsOpen(false);
      };

      document.addEventListener("keydown", onKeyDown, true);

      return () => document.removeEventListener("keydown", onKeyDown, true);
    }, [isOpen, panel, setIsOpen, triggerRef]);

    React.useEffect(() => {
      if (!isOpen || !panel) {
        return;
      }

      const frame = requestAnimationFrame(() => {
        const event = new CustomEvent("popover.openAutoFocus", { cancelable: true });

        onOpenAutoFocusRef.current?.(event);

        if (!event.defaultPrevented) {
          (panel.querySelector<HTMLElement>(FOCUSABLE) ?? panel).focus({ preventScroll: true });
        }
      });

      return () => cancelAnimationFrame(frame);
    }, [isOpen, panel]);

    const wasOpen = React.useRef(false);

    // Radix handed the focus back to the trigger when the popover closed with the focus inside it.
    React.useEffect(() => {
      if (isOpen) {
        wasOpen.current = true;

        return;
      }

      if (!wasOpen.current) {
        return;
      }

      wasOpen.current = false;

      const active = document.activeElement;

      if (!active || active === document.body || panel?.contains(active)) {
        triggerRef.current?.focus({ preventScroll: true });
      }
    }, [isOpen, panel, triggerRef]);

    return (
      <MantinePopover.Dropdown
        className={classes.shell}
        style={{ zIndex }}
        data-mantine-stop-propagation
      >
        <div
          ref={panelRef}
          role="dialog"
          tabIndex={-1}
          data-state={isOpen ? "open" : "closed"}
          className={cn(classes.panel, classes.popover, className)}
          {...props}
        >
          {children}
        </div>
      </MantinePopover.Dropdown>
    );
  },
);

PopoverContent.displayName = "PopoverContent";

type PopoverHoverProps = {
  trigger: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  children: React.ReactNode;
  contentProps?: React.ComponentPropsWithoutRef<typeof PopoverContent>;
};

const PopoverHover = ({ trigger, children, contentProps, side = "top" }: PopoverHoverProps) => {
  const [open, setOpen] = React.useState(false);

  const isControlled = React.useRef(false);
  const isMouseOver = React.useRef<boolean>(false);

  const onMouseEnter = () => {
    isMouseOver.current = true;

    if (isControlled.current) {
      return;
    }

    setOpen(true);
  };

  const onMouseLeave = () => {
    isMouseOver.current = false;

    if (isControlled.current) {
      return;
    }

    setTimeout(() => {
      setOpen(isMouseOver.current);
    }, 200);
  };

  const onOpenChange = (newOpen: boolean) => {
    isControlled.current = newOpen;

    setOpen(newOpen);
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        className={classes.trigger}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
      >
        {trigger}
      </PopoverTrigger>

      <PopoverContent
        side={side}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        {...contentProps}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
};

export { Popover, PopoverAnchor, PopoverContent, PopoverHover, PopoverTrigger };

const usePopoverContext = () => {
  const context = React.useContext(PopoverContext);

  if (!context) {
    throw new Error("Popover parts must be rendered inside <Popover>");
  }

  return context;
};

const FOCUSABLE = 'input, textarea, select, button, a[href], [tabindex]:not([tabindex="-1"])';

/**
 * A dialog or sheet opened while this popover stays up (one opened by the click that ended a text edit, say)
 * takes Escape first, even before focus has moved into it.
 */
const isBehindOpenModal = (ownNodes: Array<Element>) =>
  Array.from(document.querySelectorAll(".mantine-Modal-content, .mantine-Drawer-content")).some(
    (modal) => !ownNodes.some((node) => modal.contains(node)),
  );
