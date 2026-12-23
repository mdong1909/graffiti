import type { AgentLook } from "@graffiti/shared/agentLook.ts";
import { avatarBadgeSize } from "@graffiti/shared/avatarBadgeSize.ts";
import { Tooltip } from "@mantine/core";

import { AvatarBadge } from "../AvatarBadge.tsx";
import { StatusDot } from "../StatusDot.tsx";
import { AgentFace } from "./AgentFace.tsx";

import classes from "./Agent.module.css";

/**
 * An agent at work where people gather, after the people in a presence stack: its face with a dot
 * for its state, working (pulsing green) or waiting on someone (amber), and `label` on hover, which
 * names it, whose it is and what it's doing. The dot is a corner badge, notched into the face like
 * a person's presence dot.
 *
 * ```tsx
 * <AgentPresence look={opus} label="Opus 5.5 for Evan: running the tests" />
 * ```
 */
export function AgentPresence({
  look,
  label,
  waiting = false,
  size = 28,
}: {
  look: AgentLook;
  label: string;
  waiting?: boolean | undefined;
  size?: 24 | 28 | undefined;
}) {
  return (
    <Tooltip label={label}>
      <span className={classes.present} aria-label={label} role="img">
        <AvatarBadge
          avatar={size}
          kind="dot"
          badge={
            <StatusDot
              size={avatarBadgeSize(size, "dot")}
              state={waiting ? "degraded" : "operational"}
              pulse={!waiting}
            />
          }
        >
          <AgentFace look={{ ...look, label: undefined }} size={size} />
        </AvatarBadge>
      </span>
    </Tooltip>
  );
}
