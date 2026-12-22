import { FocusTrap, Modal, Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import * as React from "react";

import { cn } from "../lib/utils";
import { Slot } from "./slot";
import { useHideOthers } from "./use-hide-others";

import classes from "./dialog.module.css";

type DialogContextValue = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
};

const DialogContext = React.createContext<DialogContextValue | null>(null);

export type DialogProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
};

const Dialog = ({ open, defaultOpen = false, onOpenChange, children }: DialogProps) => {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);

  const isOpen = open ?? uncontrolledOpen;

  const setIsOpen = React.useCallback(
    (next: boolean) => {
      if (open === undefined) {
        setUncontrolledOpen(next);
      }

      onOpenChange?.(next);
    },
    [open, onOpenChange],
  );

  const value = React.useMemo(() => ({ isOpen, setIsOpen }), [isOpen, setIsOpen]);

  return <DialogContext.Provider value={value}>{children}</DialogContext.Provider>;
};

type DialogButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
};

const DialogTrigger = React.forwardRef<HTMLButtonElement, DialogButtonProps>(
  ({ asChild = false, onClick, ...props }, ref) => {
    const { isOpen, setIsOpen } = useDialogContext();

    const Component = asChild ? Slot : "button";

    return (
      <Component
        ref={ref}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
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

DialogTrigger.displayName = "DialogTrigger";

const DialogClose = React.forwardRef<HTMLButtonElement, DialogButtonProps>(
  ({ asChild = false, onClick, ...props }, ref) => {
    const { setIsOpen } = useDialogContext();

    const Component = asChild ? Slot : "button";

    return (
      <Component
        ref={ref}
        type="button"
        {...props}
        onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
          onClick?.(event);

          if (!event.defaultPrevented) {
            setIsOpen(false);
          }
        }}
      />
    );
  },
);

DialogClose.displayName = "DialogClose";

type DialogContentProps = Omit<React.HTMLAttributes<HTMLElement>, "onKeyDown"> & {
  /** Where the dialog sits on a phone. From 640px up every dialog is centred. */
  position?: "start" | "end" | "center";
  hideClose?: boolean;
  overlayClassName?: string;
  /** Call `preventDefault()` to keep the focus where the handler puts it. */
  onOpenAutoFocus?: (event: Event) => void;
  /** Call `preventDefault()` to keep the dialog open. */
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  /** Call `preventDefault()` to keep the dialog open. */
  onInteractOutside?: (event: Event) => void;
  /** Call `preventDefault()` to keep the dialog open. */
  onPointerDownOutside?: (event: Event) => void;
};

const INITIAL_FOCUS_MARK = "[data-dialog-initial-focus]";

const DialogContent = React.forwardRef<HTMLElement, DialogContentProps>(
  (
    {
      className,
      children,
      overlayClassName,
      position = "start",
      hideClose = false,
      onOpenAutoFocus,
      onEscapeKeyDown,
      onInteractOutside,
      onPointerDownOutside,
      ...props
    },
    forwardedRef,
  ) => {
    const { isOpen, setIsOpen } = useDialogContext();

    const [contentNode, setContentNode] = React.useState<HTMLElement | null>(null);

    useHideOthers(contentNode, isOpen);

    const setRefs = React.useCallback(
      (node: HTMLElement | null) => {
        setContentNode(node);

        if (typeof forwardedRef === "function") {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef],
    );

    // Mantine closes on Escape without saying why, so the dialog listens itself and lets a handler veto it.
    React.useEffect(() => {
      if (!isOpen) {
        return;
      }

      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== "Escape" || event.isComposing || isEscapeForInnerLayer(event)) {
          return;
        }

        onEscapeKeyDown?.(event);

        if (event.defaultPrevented) {
          return;
        }

        // Consumed, as Radix's layers did, so page-level Escape handlers leave it alone.
        event.preventDefault();
        setIsOpen(false);
      };

      window.addEventListener("keydown", onKeyDown, true);

      return () => window.removeEventListener("keydown", onKeyDown, true);
    }, [isOpen, onEscapeKeyDown, setIsOpen]);

    const onOpenAutoFocusRef = React.useRef(onOpenAutoFocus);

    onOpenAutoFocusRef.current = onOpenAutoFocus;

    const hasOpenAutoFocus = onOpenAutoFocus !== undefined;

    // Radix's `onOpenAutoFocus`, which ran as the content mounted. Mantine's trap then focuses its hidden
    // initial-focus mark a moment later, possibly more than once, so the handler runs again each time it does.
    React.useLayoutEffect(() => {
      if (!isOpen || !hasOpenAutoFocus || !contentNode) {
        return;
      }

      const runOpenAutoFocus = () => {
        const event = new CustomEvent("dialog.openAutoFocus", { cancelable: true });

        onOpenAutoFocusRef.current?.(event);

        if (!event.defaultPrevented) {
          contentNode
            .querySelector<HTMLElement>(
              'input, textarea, select, button, [tabindex]:not([tabindex="-1"])',
            )
            ?.focus();
        }
      };

      const onFocusIn = (event: FocusEvent) => {
        if (event.target instanceof HTMLElement && event.target.matches(INITIAL_FOCUS_MARK)) {
          runOpenAutoFocus();
        }
      };

      contentNode.addEventListener("focusin", onFocusIn);

      runOpenAutoFocus();

      return () => contentNode.removeEventListener("focusin", onFocusIn);
    }, [isOpen, hasOpenAutoFocus, contentNode]);

    const onOverlayClick = () => {
      const event = new CustomEvent("dialog.interactOutside", { cancelable: true });

      onPointerDownOutside?.(event);
      onInteractOutside?.(event);

      if (!event.defaultPrevented) {
        setIsOpen(false);
      }
    };

    return (
      <Modal.Root
        opened={isOpen}
        onClose={() => setIsOpen(false)}
        closeOnEscape={false}
        closeOnClickOutside={false}
        zIndex={1000}
        classNames={{ inner: classes.inner }}
        attributes={{ inner: { "data-position": position } }}
      >
        <Modal.Overlay className={overlayClassName} onClick={onOverlayClick} />
        <Modal.Content
          ref={setRefs}
          classNames={{ content: cn(classes.content, className) }}
          {...props}
        >
          {onOpenAutoFocus && <FocusTrap.InitialFocus data-dialog-initial-focus />}

          {children}

          {!hideClose && (
            <Modal.CloseButton size="sm" data-testid="btn-dialog-close" className={classes.close} />
          )}
        </Modal.Content>
      </Modal.Root>
    );
  },
);

DialogContent.displayName = "DialogContent";

type DialogHeaderProps = React.HTMLAttributes<HTMLDivElement> & {
  /** What the dialog is about, drawn bare before the title as gravity's dialogs do. */
  icon?: Icon;
};

const DialogHeader = ({ className, icon: HeaderIcon, children, ...props }: DialogHeaderProps) => (
  <div className={cn(classes.header, className)} {...props}>
    {HeaderIcon && <HeaderIcon size={16} className={classes.icon} aria-hidden />}

    <div className={classes.heading}>{children}</div>
  </div>
);

DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn(classes.footer, className)} {...props} />
);

DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <Modal.Title ref={ref} className={cn(classes.title, className)} {...props} />
  ),
);

DialogTitle.displayName = "DialogTitle";

const DialogDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <Text ref={ref} className={cn(classes.description, className)} {...props} />
));

DialogDescription.displayName = "DialogDescription";

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
};

const useDialogContext = () => {
  const context = React.useContext(DialogContext);

  if (!context) {
    throw new Error("Dialog parts must be rendered inside <Dialog>");
  }

  return context;
};

/**
 * A select, popover or menu open inside the dialog takes Escape first. Mantine marks an open combobox's input
 * and its menu items `data-mantine-stop-propagation`, and so do the ported popover's trigger and dropdown and
 * the menu's dropdown. The listener runs in the capture phase, as Mantine's own modal does, so the mark is
 * read before the inner layer closes and drops it.
 */
const isEscapeForInnerLayer = (event: KeyboardEvent) =>
  event.target instanceof Element &&
  event.target.closest('[data-mantine-stop-propagation="true"]') !== null;
