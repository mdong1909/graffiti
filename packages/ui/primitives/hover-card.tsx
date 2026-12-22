import { HoverCard as MantineHoverCard } from '@mantine/core';
import { useMergedRef } from '@mantine/hooks';
import * as React from 'react';
import { Slot } from './slot';

import { cn } from '../lib/utils';
import type { FloatingPlacement } from './floating';
import { FLOATING_Z_INDEX, toFloatingPosition, useContentZIndex, usePlacement, useReportPlacement } from './floating';
import classes from './floating.module.css';

type HoverCardContextValue = {
  setPlacement: (placement: FloatingPlacement) => void;
};

const HoverCardContext = React.createContext<HoverCardContextValue | null>(null);

type HoverCardProps = {
  /** Radix's defaults, so the card does not flash open as the pointer passes over. */
  openDelay?: number;
  closeDelay?: number;
  children?: React.ReactNode;
};

const HoverCard = ({ openDelay = 700, closeDelay = 300, children }: HoverCardProps) => {
  const [placement, setPlacement] = usePlacement();

  const value = React.useMemo(() => ({ setPlacement }), [setPlacement]);

  return (
    <HoverCardContext.Provider value={value}>
      <MantineHoverCard
        openDelay={openDelay}
        closeDelay={closeDelay}
        interactive
        position={toFloatingPosition(placement, 'bottom')}
        offset={placement.sideOffset ?? 4}
        zIndex={FLOATING_Z_INDEX}
      >
        {children}
      </MantineHoverCard>
    </HoverCardContext.Provider>
  );
};

type HoverCardTriggerProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  asChild?: boolean;
};

const HoverCardTrigger = React.forwardRef<HTMLAnchorElement, HoverCardTriggerProps>(
  ({ asChild = false, ...props }, ref) => {
    const Component = asChild ? Slot : 'a';

    return (
      <MantineHoverCard.Target>
        <Component ref={ref} {...props} />
      </MantineHoverCard.Target>
    );
  },
);

HoverCardTrigger.displayName = 'HoverCardTrigger';

type HoverCardContentProps = React.HTMLAttributes<HTMLDivElement> & FloatingPlacement;

const HoverCardContent = React.forwardRef<HTMLDivElement, HoverCardContentProps>(
  ({ className, side, align = 'center', sideOffset = 4, children, ...props }, ref) => {
    const { setPlacement } = useHoverCardContext();

    useReportPlacement(setPlacement, { side, align, sideOffset });

    const [zIndexRef, zIndex] = useContentZIndex();

    const panelRef = useMergedRef(ref, zIndexRef);

    return (
      <MantineHoverCard.Dropdown className={classes.shell} style={{ zIndex }}>
        <div ref={panelRef} className={cn(classes.panel, classes.hoverCard, className)} {...props}>
          {children}
        </div>
      </MantineHoverCard.Dropdown>
    );
  },
);

HoverCardContent.displayName = 'HoverCardContent';

export { HoverCard, HoverCardContent, HoverCardTrigger };

const useHoverCardContext = () => {
  const context = React.useContext(HoverCardContext);

  if (!context) {
    throw new Error('HoverCard parts must be rendered inside <HoverCard>');
  }

  return context;
};
