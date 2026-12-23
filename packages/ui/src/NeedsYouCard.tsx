import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { TIP_TOOLTIP } from "@graffiti/shared/tip.ts";
import { Button, Paper, Tooltip } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import type { ReactNode } from "react";

import { ControlNote } from "./ControlNote.tsx";
import { StepMark } from "./StepMark.tsx";

import classes from "./NeedsYouCard.module.css";

const OPEN = { size: "compact-sm", variant: "subtle", color: "gray", ml: "auto" } as const;

/** One way to answer a request from where it's listed: Allow, Deny, "Yes, keep it". */
export interface NeedsYouChoice {
  label: string;
  /** What answering this way does, as a tip. */
  description?: string | undefined;
  /** The answer most people give, filled; the rest are outlined. */
  primary?: boolean | undefined;
  onClick: () => void;
}

/**
 * A request waiting on you, listed away from its thread, as on a home page's Needs you. It's a
 * plain bordered `Paper` rather than a `RequestCard`'s accent ring, since a list holds several and
 * none should shout over the rest. The `path` says whose it is before the title says what it
 * is; the kind's `StepMark` matches the thread's; `ask` is one dimmed line under the title, with
 * commands in monospace; `time` is yellow, since it waits on you and may expire. `choices`
 * answer it in place, and Open sits apart at the right for anything else.
 */
export function NeedsYouCard({
  path,
  icon,
  color,
  title,
  ask,
  time,
  choices,
  href,
  pending = false,
  error,
}: {
  /** Whose request it is, outermost first: `["upload-service", "worker"]`. */
  path: ReadonlyArray<string>;
  /** The kind's mark, as its `StepRow` shows it. */
  icon: Icon;
  color: ToolColor | "gray";
  /** What it asks: "Retry uploads when R2 returns 503". */
  title: ReactNode;
  /** One line on what you're answering: "Run `aube run test:integration`". */
  ask?: ReactNode | undefined;
  /** How long it has waited or has left: "12m", "expires in 29m". */
  time?: ReactNode | undefined;
  choices: ReadonlyArray<NeedsYouChoice>;
  /** The thread, for Open. */
  href: string;
  /** An answer is on its way: the choices wait. */
  pending?: boolean | undefined;
  /** Why the last answer failed, under the buttons. */
  error?: ReactNode | undefined;
}) {
  return (
    <Paper
      component="section"
      withBorder
      radius="md"
      className={classes.card}
      aria-label={path.join(" › ")}
    >
      <div className={classes.top}>
        <StepMark icon={icon} color={color} />
        <div className={classes.text}>
          <div className={classes.path}>{path.join(" › ")}</div>
          <div className={classes.title}>{title}</div>
          {ask && <div className={classes.ask}>{ask}</div>}
        </div>
        {time && <span className={classes.time}>{time}</span>}
      </div>
      <div className={classes.actions}>
        {choices.map((choice) => {
          const button = (
            <Button
              key={choice.label}
              size="compact-sm"
              variant={choice.primary ? "filled" : "default"}
              disabled={pending}
              onClick={choice.onClick}
            >
              {choice.label}
            </Button>
          );
          return choice.description ? (
            <Tooltip key={choice.label} label={choice.description} {...TIP_TOOLTIP}>
              {button}
            </Tooltip>
          ) : (
            button
          );
        })}
        <Button component={Link} href={href} {...OPEN}>
          Open
        </Button>
      </div>
      <ControlNote size="xs">{error}</ControlNote>
    </Paper>
  );
}
