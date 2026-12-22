import { Popover as MantinePopover } from "@mantine/core";
import { useMergedRef, useUncontrolled } from "@mantine/hooks";
import * as React from "react";

import { cn } from "../lib/utils";
import type { FloatingPlacement } from "./floating";
import {
  FLOATING_Z_INDEX,
  toFloatingPosition,
  useContentZIndex,
  usePlacement,
  useReportPlacement,
} from "./floating";
import { Slot } from "./slot";

import classes from "./floating.module.css";

type TooltipContextValue = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  openAfterDelay: () => void;
  closeSoon: () => void;
  cancelPending: () => void;
  setPlacement: (placement: FloatingPlacement) => void;
};

const TooltipContext = React.createContext<TooltipContextValue | null>(null);

/** Kept so the app's root layout still mounts it; each tooltip keeps its own delay. */
const TooltipProvider = ({ children }: { children?: React.ReactNode }) => <>{children}</>;

type TooltipProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** How long the pointer rests on the trigger before the tooltip opens, in milliseconds. */
  delayDuration?: number;
  children?: React.ReactNode;
};

/**
 * Drawn as a popover with hover and focus handling, as Radix's was: Mantine's `Tooltip` takes its content as
 * a `label` prop, so it cannot keep the `TooltipTrigger`/`TooltipContent` parts callers compose.
 */
const Tooltip = ({
  open,
  defaultOpen,
  onOpenChange,
  delayDuration = 700,
  children,
}: TooltipProps) => {
  const [isOpen, setIsOpen] = useUncontrolled({
    value: open,
    defaultValue: defaultOpen,
    finalValue: false,
    onChange: onOpenChange,
  });

  const [placement, setPlacement] = usePlacement();

  const timeout = React.useRef<number | undefined>(undefined);

  const cancelPending = React.useCallback(() => window.clearTimeout(timeout.current), []);

  const openAfterDelay = React.useCallback(() => {
    cancelPending();

    timeout.current = window.setTimeout(() => setIsOpen(true), delayDuration);
  }, [cancelPending, delayDuration, setIsOpen]);

  // A short grace period lets the pointer cross from the trigger onto the content.
  const closeSoon = React.useCallback(() => {
    cancelPending();

    timeout.current = window.setTimeout(() => setIsOpen(false), 100);
  }, [cancelPending, setIsOpen]);

  React.useEffect(() => cancelPending, [cancelPending]);

  React.useEffect(() => {
    if (!isOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, setIsOpen]);

  const value = React.useMemo(
    () => ({ isOpen, setIsOpen, openAfterDelay, closeSoon, cancelPending, setPlacement }),
    [isOpen, setIsOpen, openAfterDelay, closeSoon, cancelPending, setPlacement],
  );

  return (
    <TooltipContext.Provider value={value}>
      <MantinePopover
        opened={isOpen}
        onChange={setIsOpen}
        position={toFloatingPosition(placement, "top")}
        offset={placement.sideOffset ?? 4}
        withRoles={false}
        closeOnClickOutside={false}
        closeOnEscape={false}
        zIndex={FLOATING_Z_INDEX}
      >
        {children}
      </MantinePopover>
    </TooltipContext.Provider>
  );
};

type TooltipTriggerProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
};

const TooltipTrigger = React.forwardRef<HTMLButtonElement, TooltipTriggerProps>(
  (
    {
      asChild = false,
      type = "button",
      onPointerEnter,
      onPointerLeave,
      onPointerDown,
      onFocus,
      onBlur,
      ...props
    },
    ref,
  ) => {
    const { isOpen, setIsOpen, openAfterDelay, closeSoon, cancelPending } = useTooltipContext();

    // A press focuses the trigger too, which must not reopen the tooltip it just closed.
    const isPointerDown = React.useRef(false);

    const Component = asChild ? Slot : "button";

    return (
      <MantinePopover.Target>
        <Component
          ref={ref}
          type={type}
          data-state={isOpen ? "delayed-open" : "closed"}
          {...props}
          onPointerEnter={(event: React.PointerEvent<HTMLButtonElement>) => {
            onPointerEnter?.(event);

            if (event.pointerType !== "touch") {
              openAfterDelay();
            }
          }}
          onPointerLeave={(event: React.PointerEvent<HTMLButtonElement>) => {
            onPointerLeave?.(event);
            closeSoon();
          }}
          onPointerDown={(event: React.PointerEvent<HTMLButtonElement>) => {
            onPointerDown?.(event);
            isPointerDown.current = true;
            document.addEventListener("pointerup", () => (isPointerDown.current = false), {
              once: true,
            });
            cancelPending();
            setIsOpen(false);
          }}
          onFocus={(event: React.FocusEvent<HTMLButtonElement>) => {
            onFocus?.(event);

            if (!isPointerDown.current) {
              cancelPending();
              setIsOpen(true);
            }
          }}
          onBlur={(event: React.FocusEvent<HTMLButtonElement>) => {
            onBlur?.(event);
            cancelPending();
            setIsOpen(false);
          }}
        />
      </MantinePopover.Target>
    );
  },
);

TooltipTrigger.displayName = "TooltipTrigger";

type TooltipContentProps = React.HTMLAttributes<HTMLDivElement> & FloatingPlacement;

const TooltipContent = React.forwardRef<HTMLDivElement, TooltipContentProps>(
  (
    { className, side, align, sideOffset = 4, onPointerEnter, onPointerLeave, children, ...props },
    ref,
  ) => {
    const { isOpen, setPlacement, cancelPending, closeSoon } = useTooltipContext();

    useReportPlacement(setPlacement, { side, align, sideOffset });

    const [zIndexRef, zIndex] = useContentZIndex();

    const panelRef = useMergedRef(ref, zIndexRef);

    return (
      <MantinePopover.Dropdown className={classes.shell} style={{ zIndex }}>
        <div
          ref={panelRef}
          role="tooltip"
          data-state={isOpen ? "delayed-open" : "closed"}
          className={cn(classes.panel, classes.tooltip, className)}
          {...props}
          onPointerEnter={(event) => {
            onPointerEnter?.(event);
            cancelPending();
          }}
          onPointerLeave={(event) => {
            onPointerLeave?.(event);
            closeSoon();
          }}
        >
          {children}
        </div>
      </MantinePopover.Dropdown>
    );
  },
);

TooltipContent.displayName = "TooltipContent";

/** Gravity draws floating content without an arrow; kept so callers that place one still render. */
const TooltipArrow = (_props: { className?: string }) => null;

export { Tooltip, TooltipArrow, TooltipContent, TooltipProvider, TooltipTrigger };

const useTooltipContext = () => {
  const context = React.useContext(TooltipContext);

  if (!context) {
    throw new Error("Tooltip parts must be rendered inside <Tooltip>");
  }

  return context;
};
