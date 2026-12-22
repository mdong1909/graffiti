import { Menu } from '@mantine/core';
import { useMergedRef, useUncontrolled } from '@mantine/hooks';
import * as React from 'react';
import { Slot } from './slot';

import { cn } from '../lib/utils';
import type { FloatingPlacement } from './floating';
import {
  FLOATING_Z_INDEX,
  toFloatingPosition,
  useContentZIndex,
  useDismissOnOutside,
  usePlacement,
  useReportPlacement,
} from './floating';
import classes from './floating.module.css';

type DropdownMenuContextValue = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  setPlacement: (placement: FloatingPlacement) => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  contentRef: React.RefObject<HTMLDivElement | null>;
};

const DropdownMenuContext = React.createContext<DropdownMenuContextValue | null>(null);

type DropdownMenuProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
};

/**
 * Items that open a dialog rendered inside the menu call `onSelect`'s `preventDefault()`, so the menu stays
 * open (and the dialog mounted) behind the dialog, as it did with Radix. Presses inside that dialog do not
 * close the menu (`useDismissOnOutside`).
 */
const DropdownMenu = ({ open, defaultOpen, onOpenChange, children }: DropdownMenuProps) => {
  const [isOpen, setIsOpen] = useUncontrolled({
    value: open,
    defaultValue: defaultOpen,
    finalValue: false,
    onChange: onOpenChange,
  });

  const [placement, setPlacement] = usePlacement();

  const triggerRef = React.useRef<HTMLElement | null>(null);
  const contentRef = React.useRef<HTMLDivElement | null>(null);

  useDismissOnOutside({
    isOpen,
    getOwnNodes: () => [triggerRef.current, contentRef.current],
    onDismiss: () => setIsOpen(false),
  });

  const value = React.useMemo(
    () => ({ isOpen, setIsOpen, setPlacement, triggerRef, contentRef }),
    [isOpen, setIsOpen, setPlacement],
  );

  return (
    <DropdownMenuContext.Provider value={value}>
      <Menu
        opened={isOpen}
        onChange={setIsOpen}
        position={toFloatingPosition(placement, 'bottom')}
        offset={placement.sideOffset ?? 4}
        closeOnItemClick={false}
        closeOnClickOutside={false}
        zIndex={FLOATING_Z_INDEX}
      >
        {children}
      </Menu>
    </DropdownMenuContext.Provider>
  );
};

type DropdownMenuTriggerProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
};

const DropdownMenuTrigger = React.forwardRef<HTMLButtonElement, DropdownMenuTriggerProps>(
  ({ asChild = false, ...props }, ref) => {
    const { isOpen, triggerRef } = useDropdownMenuContext();

    const mergedRef = useMergedRef(ref, triggerRef);

    const Component = asChild ? Slot : 'button';

    return (
      <Menu.Target>
        <Component ref={mergedRef} type="button" data-state={isOpen ? 'open' : 'closed'} {...props} />
      </Menu.Target>
    );
  },
);

DropdownMenuTrigger.displayName = 'DropdownMenuTrigger';

type DropdownMenuContentProps = React.HTMLAttributes<HTMLDivElement> &
  FloatingPlacement & {
    /** Kept for the Radix-era callers: the content mounts whenever the menu is open. */
    forceMount?: true;
  };

const DropdownMenuContent = React.forwardRef<HTMLDivElement, DropdownMenuContentProps>(
  ({ className, side, align, sideOffset = 4, forceMount: _forceMount, children, ...props }, ref) => {
    const { isOpen, setPlacement, contentRef } = useDropdownMenuContext();

    useReportPlacement(setPlacement, { side, align, sideOffset });

    const [zIndexRef, zIndex] = useContentZIndex();

    const panelRef = useMergedRef(ref, zIndexRef);

    return (
      <Menu.Dropdown ref={contentRef} className={classes.shell} style={{ zIndex }} data-mantine-stop-propagation>
        <div
          ref={panelRef}
          data-state={isOpen ? 'open' : 'closed'}
          className={cn(classes.panel, classes.menu, className)}
          {...props}
        >
          {children}
        </div>
      </Menu.Dropdown>
    );
  },
);

DropdownMenuContent.displayName = 'DropdownMenuContent';

type DropdownMenuItemProps = Omit<React.HTMLAttributes<HTMLButtonElement>, 'onSelect'> & {
  /** Draws the item on its one child, such as a `Link` or the `div` a dialog trigger wraps. */
  asChild?: boolean;
  inset?: boolean;
  disabled?: boolean;
  /** Call `preventDefault()` to keep the menu open. */
  onSelect?: (event: Event) => void;
};

const DropdownMenuItem = React.forwardRef<HTMLButtonElement, DropdownMenuItemProps>(
  ({ asChild = false, inset, disabled, className, children, onClick, onKeyDown, onSelect, ...props }, ref) => {
    const { setIsOpen } = useDropdownMenuContext();

    const onItemClick = (event: React.MouseEvent<HTMLButtonElement>) => {
      if (disabled) {
        event.preventDefault();

        return;
      }

      onClick?.(event);

      if (event.defaultPrevented) {
        return;
      }

      const selectEvent = new CustomEvent('menu.itemSelect', { cancelable: true });

      onSelect?.(selectEvent);

      if (!selectEvent.defaultPrevented) {
        setIsOpen(false);
      }
    };

    // A `div` or link drawn as an item does not click on Enter/Space by itself, as Radix's items did.
    const onItemKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
      onKeyDown?.(event);

      // Typed as a button, but `asChild` draws it on a link or a `div`.
      const element: HTMLElement = event.currentTarget;

      if (event.defaultPrevented || element instanceof HTMLButtonElement) {
        return;
      }

      if (event.key === ' ' || (event.key === 'Enter' && !(element instanceof HTMLAnchorElement))) {
        event.preventDefault();
        element.click();
      }
    };

    const shared = {
      ...props,
      ref,
      disabled,
      'data-disabled': disabled || undefined,
      closeMenuOnClick: false,
      className: cn(classes.item, inset && classes.inset, className),
      classNames: { itemLabel: classes.itemLabel },
      onClick: onItemClick,
      onKeyDown: onItemKeyDown,
    };

    if (asChild) {
      const child = React.Children.only(children);

      if (!React.isValidElement<{ children?: React.ReactNode }>(child)) {
        return null;
      }

      return (
        <Menu.Item
          {...shared}
          renderRoot={({ children: inner, ...rootProps }: React.HTMLAttributes<HTMLElement>) => (
            <Slot {...rootProps}>{React.cloneElement(child, undefined, inner)}</Slot>
          )}
        >
          {child.props.children}
        </Menu.Item>
      );
    }

    return <Menu.Item {...shared}>{children}</Menu.Item>;
  },
);

DropdownMenuItem.displayName = 'DropdownMenuItem';

const DropdownMenuLabel = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & {
    inset?: boolean;
  }
>(({ className, inset, ...props }, ref) => (
  <Menu.Label ref={ref} className={cn(inset && classes.inset, className)} {...props} />
));

DropdownMenuLabel.displayName = 'DropdownMenuLabel';

const DropdownMenuSeparator = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>((props, ref) => (
  <Menu.Divider ref={ref} {...props} />
));

DropdownMenuSeparator.displayName = 'DropdownMenuSeparator';

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
};

const useDropdownMenuContext = () => {
  const context = React.useContext(DropdownMenuContext);

  if (!context) {
    throw new Error('DropdownMenu parts must be rendered inside <DropdownMenu>');
  }

  return context;
};
