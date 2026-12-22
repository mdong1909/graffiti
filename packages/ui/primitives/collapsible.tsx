import { Collapse } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import * as React from "react";

import { Slot } from "./slot";

type CollapsibleContextValue = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  contentId: string;
};

const CollapsibleContext = React.createContext<CollapsibleContextValue | null>(null);

type CollapsibleProps = React.HTMLAttributes<HTMLDivElement> & {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
};

// Radix's Collapsible API on Mantine's `Collapse`, keeping Radix's `data-state` on each part: the E2E fixtures and
// callers' styles read it.
const Collapsible = React.forwardRef<HTMLDivElement, CollapsibleProps>(
  ({ open, defaultOpen, onOpenChange, ...props }, ref) => {
    const [isOpen, setIsOpen] = useUncontrolled({
      value: open,
      defaultValue: defaultOpen,
      finalValue: false,
      onChange: onOpenChange,
    });

    const contentId = React.useId();

    const value = React.useMemo(
      () => ({ isOpen, setIsOpen, contentId }),
      [isOpen, setIsOpen, contentId],
    );

    return (
      <CollapsibleContext.Provider value={value}>
        <div ref={ref} data-state={toState(isOpen)} {...props} />
      </CollapsibleContext.Provider>
    );
  },
);

Collapsible.displayName = "Collapsible";

type CollapsibleTriggerProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
};

const CollapsibleTrigger = React.forwardRef<HTMLButtonElement, CollapsibleTriggerProps>(
  ({ asChild = false, onClick, ...props }, ref) => {
    const { isOpen, setIsOpen, contentId } = useCollapsibleContext();

    const Component = asChild ? Slot : "button";

    return (
      <Component
        ref={ref}
        type="button"
        aria-controls={contentId}
        aria-expanded={isOpen}
        data-state={toState(isOpen)}
        {...props}
        onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
          onClick?.(event);

          if (!event.defaultPrevented) {
            setIsOpen(!isOpen);
          }
        }}
      />
    );
  },
);

CollapsibleTrigger.displayName = "CollapsibleTrigger";

// Mantine's collapse calls its transition handlers with no event.
const CollapsibleContent = React.forwardRef<
  HTMLDivElement,
  Omit<React.HTMLAttributes<HTMLDivElement>, "onTransitionEnd" | "onTransitionStart">
>((props, ref) => {
  const { isOpen, contentId } = useCollapsibleContext();

  return (
    <Collapse
      ref={ref}
      id={contentId}
      expanded={isOpen}
      keepMounted={false}
      data-state={toState(isOpen)}
      {...props}
    />
  );
});

CollapsibleContent.displayName = "CollapsibleContent";

export { Collapsible, CollapsibleContent, CollapsibleTrigger };

const useCollapsibleContext = () => {
  const context = React.useContext(CollapsibleContext);

  if (!context) {
    throw new Error("Collapsible parts must be used within <Collapsible>");
  }

  return context;
};

const toState = (isOpen: boolean) => (isOpen ? "open" : "closed");
