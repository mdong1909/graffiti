import { POSITIVE_COLOR } from "@graffiti/shared/theme/color.ts";
import { ActionIcon, Alert, CloseButton, Loader } from "@mantine/core";
import type { AlertProps, MantineColor } from "@mantine/core";
import {
  CheckCircleIcon,
  InfoIcon,
  WarningIcon,
  WarningOctagonIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";

import classes from "./Notice.module.css";

/** What a notice says about what it's about. */
export type NoticeTone = "info" | "warning" | "danger" | "positive" | "neutral";

const TONE_ICONS: Record<NoticeTone, Icon> = {
  info: InfoIcon,
  warning: WarningIcon,
  danger: WarningOctagonIcon,
  positive: CheckCircleIcon,
  neutral: InfoIcon,
};

/** Each tone's palette color; the theme's `Alert` draws its tint and ink. */
const TONE_COLORS: Record<NoticeTone, MantineColor> = {
  info: "blue",
  warning: "orange",
  danger: "red",
  positive: POSITIVE_COLOR,
  neutral: "gray",
};

/** The parts of `Alert` Notice lays out: the banner form, and an element in the icon's place. */
const ALERT_CLASSES = {
  root: classes.notice,
  wrapper: classes.wrapper,
  icon: classes.icon,
  body: classes.body,
} satisfies AlertProps["classNames"];

/**
 * A note in a page or a transcript, as one tinted line in its tone (never a colored edge): its
 * tone's icon, the words, an `action` (a link or button), and Dismiss. It's Mantine's `Alert`,
 * which the theme draws this way. `running` swaps the icon for a spinner, for a problem being
 * handled (a retry) rather than one that's stuck. `banner` spans the frame under a header,
 * centered, for something about the whole page; the app's site banner is one. Warnings and
 * dangers are announced; the rest are polite.
 */
export function Notice({
  tone,
  title,
  icon,
  banner = false,
  running = false,
  action,
  onDismiss,
  dismissLabel = "Dismiss",
  className,
  "data-testid": testId,
  children,
}: {
  tone: NoticeTone;
  /** A bold first line, for a notice that needs a heading over its words. */
  title?: ReactNode | undefined;
  /**
   * In place of the tone's icon: a Phosphor icon, or an element such as the face of the person
   * it's about, centered on the first line.
   */
  icon?: Icon | ReactElement | undefined;
  banner?: boolean | undefined;
  running?: boolean | undefined;
  /** A link or button after the words: Host settings, Sign in, Switch account. */
  action?: ReactNode | undefined;
  onDismiss?: (() => void) | undefined;
  dismissLabel?: string | undefined;
  /** On the outermost element: the banner's frame, or the notice itself. */
  className?: string | undefined;
  "data-testid"?: string | undefined;
  children?: ReactNode;
}) {
  const ToneIcon = icon === undefined || isValidElement(icon) ? TONE_ICONS[tone] : icon;
  // Dismiss is Notice's own rather than Alert's close button, so it keeps its place at the end
  // of the line and its hit area, and in a banner sits at the frame's edge.
  const notice = (
    <Alert
      color={TONE_COLORS[tone]}
      icon={
        running ? (
          <Loader size={14} />
        ) : isValidElement(icon) ? (
          <span className={classes.mark} aria-hidden>
            {icon}
          </span>
        ) : (
          <ToneIcon size={16} weight="fill" aria-hidden />
        )
      }
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      classNames={ALERT_CLASSES}
      data-testid={testId}
      {...(!banner && className !== undefined && { className })}
    >
      <div className={classes.line}>
        <div className={classes.text}>
          {title && <h5 className={classes.title}>{title}</h5>}
          {children}
          {banner && action && <span className={classes.action}>{action}</span>}
        </div>
        {!banner && action && <span className={classes.action}>{action}</span>}
        {onDismiss &&
          (banner ? (
            <CloseButton
              size="sm"
              variant="transparent"
              className={classes.close}
              aria-label={dismissLabel}
              onClick={onDismiss}
            />
          ) : (
            <ActionIcon
              size="sm"
              variant="transparent"
              className={classes.dismiss}
              c="inherit"
              aria-label={dismissLabel}
              onClick={onDismiss}
            >
              <XIcon size={14} />
            </ActionIcon>
          ))}
      </div>
    </Alert>
  );
  return banner ? (
    <div className={className ? `${classes.banner} ${className}` : classes.banner}>{notice}</div>
  ) : (
    notice
  );
}
