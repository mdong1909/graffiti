import { useInOverlapStack } from "@graffiti/client/overlapStackContext.ts";
import { useOnline } from "@graffiti/client/presence/useOnline.ts";
import { fbs } from "fbtee";
import type { ReactNode } from "react";

import { StatusDotOn } from "../StatusDot.tsx";

/**
 * Avatars this wide and up name their dot's state in a tip: from a hover card's photo (48px) up,
 * where the dot is 10px or more. Below it, in lists and rows, the dot is 6–8px, too small to
 * point at, and the row around it is usually a link already.
 */
const TIP_FROM_AVATAR = 48;

/**
 * An avatar with a teal dot while its person is online and an amber one while they're idle.
 * Offline draws nothing: most people aren't in the app most of the time, and a gray dot on every
 * avatar would only say so. In an `OverlapStack` nobody's shows.
 * On a large avatar, hovering or focusing the dot says "Online" or "Idle".
 */
export function AvatarPresence({
  id,
  avatar,
  tip = avatar >= TIP_FROM_AVATAR,
  children,
}: {
  /** Their id in the online room. */
  id: string;
  /** The avatar's width in pixels, which sizes and places the dot. */
  avatar: number;
  /**
   * Names the dot's state in a tip and puts it in the tab order. On from 48px avatars up; pass
   * `false` inside a link or button, which can't hold something focusable of its own.
   */
  tip?: boolean | undefined;
  children: ReactNode;
}) {
  // Nobody's dot shows in a stack, so the room isn't asked about them.
  const status = useOnline(useInOverlapStack() ? null : id)?.status ?? "offline";
  return (
    <StatusDotOn
      color={status === "idle" ? "yellow" : "teal"}
      avatar={avatar}
      hidden={status === "offline"}
      tip={
        !tip || status === "offline"
          ? undefined
          : status === "idle"
            ? fbs(
                "Idle",
                "Tip on the presence dot of someone who has the app open but isn't using it",
              )
            : fbs("Online", "Tip on the presence dot of someone using the app right now")
      }
    >
      {children}
    </StatusDotOn>
  );
}
