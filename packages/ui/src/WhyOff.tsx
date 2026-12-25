import { Card, Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ReactElement, ReactNode } from "react";

import { Mark } from "./Mark.tsx";
import type { IdentityPerson } from "./people/identity.tsx";
import { PersonAvatar } from "./people/PersonAvatar.tsx";
import { RelativeTime } from "./RelativeTime.tsx";

import classes from "./WhyOff.module.css";

/** Why something can't be used now: what stops it, who set that and when. */
export interface OffReason {
  /** The kind of reason: a cloud crossed out for offline, a lock for not theirs. */
  icon: Icon;
  /** Whom it's about, whose face takes the icon's place, so it says whom to ask at a glance. */
  who?: IdentityPerson | null | undefined;
  /**
   * What's so, with no period: "work-laptop went offline". The name in it links to where it's fixed,
   * for someone who can fix it, and no link follows the words.
   */
  words: ReactNode;
  /** When that began, written after the words: "2 hours ago". */
  at?: number | null | undefined;
  /** What the person who set it wrote about it. */
  note?: string | null | undefined;
}

/**
 * Why a control can't be used, in words beside it or under it, never only in a tip, which a phone has
 * none of. It's gray: nothing went wrong. A failure is a `ControlNote`, and what's never someone's to
 * use isn't shown at all.
 *
 * ```tsx
 * <WhyOff reason={{ icon: CloudSlashIcon, words: <><HostLink /> went offline</>, at: host.seenAt }} />
 * ```
 */
export function WhyOff({ reason }: { reason: OffReason }): ReactElement {
  const { icon: ReasonIcon, who, words, at, note } = reason;
  return (
    <span className={classes.line}>
      <span className={classes.mark}>
        {who ? <PersonAvatar person={who} size={16} /> : <ReasonIcon size={14} aria-hidden />}
      </span>
      <span>
        {words}
        <Since at={at} />
        {note ? <>: “{note}”</> : null}
      </span>
    </span>
  );
}

/**
 * A control with why it's off beside it, or under it where there isn't room. With no `reason` it's the
 * control alone.
 */
export function WithWhyOff({
  reason,
  children,
}: {
  reason: OffReason | null;
  children: ReactNode;
}): ReactElement {
  return reason === null ? (
    <>{children}</>
  ) : (
    <div className={classes.beside}>
      <WhyOff reason={reason} />
      {children}
    </div>
  );
}

/**
 * The same reason in place of a part of a page, as a row of its own, with its fix as a button
 * (`action`) for someone who can make it. Its words wrap and are never cut, since they're all there is.
 */
export function WhyOffRow({
  reason: { icon, who, words, at, note },
  action,
}: {
  reason: OffReason;
  action?: ReactNode | undefined;
}): ReactElement {
  return (
    <Card withBorder padding={0} className={classes.row}>
      <div className={classes.rowLine}>
        {who ? (
          <PersonAvatar person={who} size={28} />
        ) : (
          <Mark icon={icon} color="gray" size="sm" />
        )}
        <div className={classes.rowWords}>
          <Text fz="sm" fw={500}>
            {words}
            <Since at={at} />
          </Text>
          {note ? (
            <Text fz="xs" c="dimmed">
              “{note}”
            </Text>
          ) : null}
        </div>
        {action ? <div className={classes.rowAction}>{action}</div> : null}
      </div>
    </Card>
  );
}

function Since({ at }: { at: number | null | undefined }): ReactElement | null {
  return at === null || at === undefined ? null : (
    <>
      {" "}
      <RelativeTime at={at} sentence />
    </>
  );
}
