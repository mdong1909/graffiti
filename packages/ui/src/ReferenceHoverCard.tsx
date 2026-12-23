import { HoverCard } from "@mantine/core";
import type { FloatingPosition } from "@mantine/core";
import type { Request } from "@nkzw/fate";
import { cloneElement, isValidElement, useRef } from "react";
import type { FocusEvent, PointerEvent, ReactElement, ReactNode } from "react";
import { useFateClient } from "react-fate";

import { LINK_HOVER_DELAY_MS } from "./hoverDelay.ts";
import { ReferenceLengthProvider } from "./ReferenceLengthProvider.tsx";

type ReferenceHoverCardProps = {
  card: ReactNode;
  /**
   * What `card` reads, as a fate request. It starts once the pointer has rested on the target for
   * a moment or the target takes focus, before the open delay ends, so the card's data is usually
   * in the cache by the time it opens, and a pointer crossing a list of names asks for nothing.
   * Leave it out for a card drawn from data the page already has.
   */
  request?: Request | undefined;
  /** In pixels: 360, or narrower for a card with less to say. */
  width?: number | undefined;
  /** Where the card opens: beside its target when below would cover what it's about. */
  position?: FloatingPosition | undefined;
  /** One element, as `HoverCard.Target` requires. */
  children: ReactNode;
};

/**
 * Wraps a reference (`InlineReference`, a person's name, a row) so hovering it shows `card`. Every
 * hover card in an app is one of these, so they open, close and size alike.
 */
export function ReferenceHoverCard({ request, ...props }: ReferenceHoverCardProps) {
  return request ? <RequestingHoverCard request={request} {...props} /> : <Card {...props} />;
}

/** A card that starts its request on intent. Its own component, since only it needs fate. */
function RequestingHoverCard({
  request,
  ...props
}: ReferenceHoverCardProps & { request: Request }) {
  const fate = useFateClient();
  const resting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const start = () => {
    // The card reads the same request and shows its own failure.
    fate.request(request).catch(() => {});
  };
  return (
    <Card
      {...props}
      intent={{
        onPointerEnter: (event) => {
          // A card never opens on touch, so a finger scrolling past asks for nothing either.
          if (event.pointerType === "mouse") {
            clearTimeout(resting.current);
            resting.current = setTimeout(start, LINK_HOVER_DELAY_MS);
          }
        },
        onPointerLeave: () => clearTimeout(resting.current),
        onFocus: start,
      }}
    />
  );
}

function Card({
  card,
  width = 360,
  position = "bottom-start",
  intent,
  children,
}: Omit<ReferenceHoverCardProps, "request"> & { intent?: IntentHandlers }) {
  return (
    <HoverCard
      width={width}
      openDelay={350}
      closeDelay={120}
      position={position}
      shadow="md"
      withinPortal
      middlewares={{ flip: { fallbackPlacements: fallbacksFor(position) } }}
    >
      <HoverCard.Target>{intent ? withHandlers(children, intent) : children}</HoverCard.Target>
      <HoverCard.Dropdown p="md">
        <ReferenceLengthProvider length="compact">{card}</ReferenceLengthProvider>
      </HoverCard.Dropdown>
    </HoverCard>
  );
}

/**
 * Where a card beside its target goes when that side has no room: the other side, then below, then
 * above. On a phone there's rarely room on either side of an avatar, and with only the other side
 * to try, the card stays put and runs off the screen. A card above or below keeps Mantine's own
 * fallback, the opposite side.
 */
function fallbacksFor(position: FloatingPosition): Array<FloatingPosition> | undefined {
  const [side, align] = position.split("-");
  if (side !== "left" && side !== "right") {
    return undefined;
  }
  const other = side === "left" ? "right" : "left";
  return [
    align === "start" || align === "end" ? `${other}-${align}` : other,
    "bottom-start",
    "top-start",
  ];
}

type IntentHandlers = {
  onPointerEnter: (event: PointerEvent) => void;
  onPointerLeave: (event: PointerEvent) => void;
  onFocus: (event: FocusEvent) => void;
};

/**
 * Adds `handlers` to `children`, after any the child already has. `children` must be a single
 * element, as `HoverCard.Target` requires.
 */
function withHandlers(children: ReactNode, handlers: IntentHandlers): ReactNode {
  if (!isValidElement<Partial<IntentHandlers>>(children)) {
    return children;
  }
  const child: ReactElement<Partial<IntentHandlers>> = children;
  return cloneElement(child, {
    onPointerEnter: (event: PointerEvent) => {
      child.props.onPointerEnter?.(event);
      handlers.onPointerEnter(event);
    },
    onPointerLeave: (event: PointerEvent) => {
      child.props.onPointerLeave?.(event);
      handlers.onPointerLeave(event);
    },
    onFocus: (event: FocusEvent) => {
      child.props.onFocus?.(event);
      handlers.onFocus(event);
    },
  });
}
