import { ActionIcon, Alert, Loader } from "@mantine/core";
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

import { POSITIVE_COLOR } from "../gravity/base/color";

import classes from "./notice.module.css";

type NoticeTone = "info" | "warning" | "danger" | "positive" | "neutral";

type NoticeProps = {
  tone: NoticeTone;
  /** A bold first line, for a notice that needs a heading over its words. */
  title?: ReactNode;
  /** In place of the tone's icon: a Phosphor icon, or an element such as a person's face. */
  icon?: Icon | ReactElement;
  /** A spinner in the icon's place, for a problem being handled rather than one that's stuck. */
  isRunning?: boolean;
  /** A link or button after the words. */
  action?: ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
  "data-testid"?: string;
  children?: ReactNode;
};

/**
 * Gravity's note in a page: one tinted block in its tone (never a coloured edge) with the tone's
 * icon, the words, an `action` and Dismiss. Warnings and dangers are announced; the rest are polite.
 */
export const Notice = ({
  tone,
  title,
  icon,
  isRunning = false,
  action,
  onDismiss,
  dismissLabel = "Dismiss",
  className,
  "data-testid": testId,
  children,
}: NoticeProps) => {
  const ToneIcon = icon === undefined || isValidElement(icon) ? TONE_ICONS[tone] : icon;

  return (
    <Alert
      color={TONE_COLORS[tone]}
      title={title ? <h5 className={classes.title}>{title}</h5> : undefined}
      icon={
        isRunning ? (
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
      className={className}
      data-testid={testId}
    >
      <div className={classes.line}>
        <div className={classes.text}>{children}</div>
        {action && <span className={classes.action}>{action}</span>}
        {onDismiss && (
          <ActionIcon
            size="sm"
            variant="transparent"
            c="inherit"
            aria-label={dismissLabel}
            onClick={onDismiss}
          >
            <XIcon size={14} />
          </ActionIcon>
        )}
      </div>
    </Alert>
  );
};

const TONE_ICONS: Record<NoticeTone, Icon> = {
  info: InfoIcon,
  warning: WarningIcon,
  danger: WarningOctagonIcon,
  positive: CheckCircleIcon,
  neutral: InfoIcon,
};

const TONE_COLORS: Record<NoticeTone, MantineColor> = {
  info: "blue",
  warning: "yellow",
  danger: "red",
  positive: POSITIVE_COLOR,
  neutral: "gray",
};

const ALERT_CLASSES = {
  icon: classes.icon,
} satisfies AlertProps["classNames"];
