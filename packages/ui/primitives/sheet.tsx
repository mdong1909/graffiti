import { Drawer } from "@mantine/core";
import { useMergedRef, useUncontrolled } from "@mantine/hooks";
import * as React from "react";

import { cn } from "../lib/utils";
import { useHideOthers } from "./use-hide-others";

import classes from "./sheet.module.css";

type SheetContextValue = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
};

const SheetContext = React.createContext<SheetContextValue | null>(null);

type SheetProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
};

const Sheet = ({ open, defaultOpen, onOpenChange, children }: SheetProps) => {
  const [isOpen, setIsOpen] = useUncontrolled({
    value: open,
    defaultValue: defaultOpen,
    finalValue: false,
    onChange: onOpenChange,
  });

  const value = React.useMemo(() => ({ isOpen, setIsOpen }), [isOpen, setIsOpen]);

  return <SheetContext.Provider value={value}>{children}</SheetContext.Provider>;
};

type SheetPosition = "top" | "bottom" | "left" | "right";

type SheetSize = "content" | "default" | "sm" | "lg" | "xl" | "full";

type SheetContentProps = React.HTMLAttributes<HTMLDivElement> & {
  position?: SheetPosition;
  size?: SheetSize;
  showOverlay?: boolean;
  /** A class for the overlay behind the sheet. */
  sheetClass?: string;
};

const SheetContent = React.forwardRef<HTMLDivElement, SheetContentProps>(
  (
    {
      position = "right",
      size = "default",
      className,
      sheetClass,
      showOverlay = true,
      children,
      ...props
    },
    ref,
  ) => {
    const { isOpen, setIsOpen } = useSheetContext();

    const [contentNode, setContentNode] = React.useState<HTMLDivElement | null>(null);

    const mergedRef = useMergedRef(ref, setContentNode);

    useHideOthers(contentNode, isOpen);

    return (
      <Drawer.Root
        opened={isOpen}
        onClose={() => setIsOpen(false)}
        position={position}
        size={SIZES[size]}
        zIndex={1000}
      >
        {showOverlay && <Drawer.Overlay className={cn(classes.overlay, sheetClass)} />}

        <Drawer.Content
          ref={mergedRef}
          data-position={position}
          classNames={{ content: cn(classes.content, className) }}
          {...props}
        >
          {children}

          <Drawer.CloseButton aria-label="Close" className={classes.close} />
        </Drawer.Content>
      </Drawer.Root>
    );
  },
);

SheetContent.displayName = "SheetContent";

const SheetTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <Drawer.Title ref={ref} className={cn(classes.title, className)} {...props} />
  ),
);

SheetTitle.displayName = "SheetTitle";

export { Sheet, SheetContent, SheetTitle };

const useSheetContext = () => {
  const context = React.useContext(SheetContext);

  if (!context) {
    throw new Error("Sheet parts must be rendered inside <Sheet>");
  }

  return context;
};

// The share of the screen the sheet takes along its edge, as the Radix-era sizes had it.
const SIZES: Record<SheetSize, string> = {
  content: "auto",
  default: "33.333%",
  sm: "25%",
  lg: "50%",
  xl: "83.333%",
  full: "100%",
};
