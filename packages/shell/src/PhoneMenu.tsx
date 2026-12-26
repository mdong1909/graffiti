import { MOTION_MS } from "@graffiti/ui/theme";
import { useReducedMotion } from "@graffiti/ui/theme/reducedMotion";
import { ActionIcon, CloseButton, Drawer } from "@mantine/core";
import type { MantineTransition, TransitionProps } from "@mantine/core";
import { ListIcon } from "@phosphor-icons/react";
import { Link, useRouter } from "@void/react";
import type { LinkProps } from "@void/react";
import { useState } from "react";
import type { ReactNode } from "react";

import classes from "./PhoneMenu.module.css";

export interface PhoneMenuProps {
  /** Who's signed in, at the top, linking to their account. */
  user: { name: string; email: string; avatar: ReactNode; href: LinkProps["href"] };
  /** Where the app goes: a `SidebarLink` each, `expanded`. */
  children: ReactNode;
  /** Under a line, last: what the account menu holds on wider screens, given a function to close the menu. */
  account?: ((close: () => void) => ReactNode) | undefined;
}

/** In from the right edge, solid all the way: Mantine's own slide also fades, which hides most of the move. */
const SLIDE: MantineTransition = {
  in: { transform: "translateX(0)" },
  out: { transform: "translateX(100%)" },
  transitionProperty: "transform",
};

const SLIDE_PROPS: Partial<Omit<TransitionProps, "mounted">> = {
  transition: SLIDE,
  duration: MOTION_MS.move,
  exitDuration: MOTION_MS.base,
  timingFunction: "var(--graffiti-ease-settle)",
};

/**
 * Phones only: the button at the header's right end that opens everything the sidebar and the
 * account menu hold, so the header can stay short. Going to another page closes it.
 */
export function PhoneMenu({ user, children, account }: PhoneMenuProps) {
  // The page it was opened on. Going anywhere else closes it, and forgets the page, so coming back
  // doesn't open it again.
  const { path } = useRouter();
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  if (openedOn !== null && openedOn !== path) {
    setOpenedOn(null);
  }
  const opened = openedOn === path;
  const close = () => setOpenedOn(null);
  const isMotionReduced = useReducedMotion();

  return (
    <>
      <ActionIcon
        variant="subtle"
        color="gray"
        size="lg"
        className={classes.button}
        aria-label="Menu"
        aria-expanded={opened}
        onClick={() => setOpenedOn(path)}
      >
        <ListIcon size={20} />
      </ActionIcon>

      <Drawer
        opened={opened}
        onClose={close}
        position="right"
        size={320}
        withCloseButton={false}
        // Left to the theme when motion is reduced: durations given here would override its none.
        transitionProps={isMotionReduced ? undefined : SLIDE_PROPS}
        // On the dialog itself: a label on `Drawer` lands on its root, and the dialog goes unnamed.
        attributes={{ content: { "aria-label": "Menu" } }}
        classNames={{ body: classes.body }}
      >
        <div className={classes.top}>
          {/* Closed by hand: the page it leads to may be the one that's open. */}
          <Link href={user.href} className={classes.user} onClick={close}>
            {user.avatar}
            <span className={classes.userText}>
              <span className={classes.name}>{user.name}</span>
              <span className={classes.email}>{user.email}</span>
            </span>
          </Link>
          <CloseButton className={classes.close} onClick={close} aria-label="Close menu" />
        </div>

        <nav className={classes.links} data-expanded="true" aria-label="Menu">
          {children}
        </nav>

        {account && (
          <div className={classes.account} data-expanded="true">
            {account(close)}
          </div>
        )}
      </Drawer>
    </>
  );
}
