import type { AgentLook } from "@graffiti/shared/agentLook.ts";
import type { ReactNode } from "react";

import { agentStyle } from "./agent.ts";
import { AgentLogo } from "./AgentLogo.tsx";

import classes from "./Agent.module.css";

/** In a row or a sentence (16), a byline (20, 28, 36), a presence stack (24, 28), or a card (40). */
export type AgentFaceSize = 16 | 20 | 24 | 28 | 36 | 40;

/**
 * An agent's face: round, where a person's is a squircle, so the shape says it's an agent before a
 * picture loads. Its look's picture, or its logo on its tint. An agent in a role takes the role's
 * look, and passes its model's as `corner`; the header passes its harness's logo as `badge`. Either
 * sits on the lower-right corner, ringed in the page's color, from 28px up. Put `AgentName` beside
 * it with the same look.
 *
 * ```tsx
 * <AgentFace look={securityReviewer} corner={opus} size={36} />
 * ```
 */
export function AgentFace({
  look,
  size,
  corner,
  badge,
}: {
  look: AgentLook;
  size: AgentFaceSize;
  /** The model under a role, drawn on the corner in its own tint. */
  corner?: AgentLook | undefined;
  /** Any other mark on the corner, like the harness's logo in a thread's header. */
  badge?: ReactNode;
}) {
  const badgeSize = Math.round(size * 0.46);
  const cornerShown = size >= 28 ? (corner ?? null) : null;
  const badgeShown = size >= 28 && cornerShown === null ? badge : undefined;
  return (
    <span
      className={classes.face}
      style={{ ...agentStyle(look), width: size, height: size }}
      role="img"
      aria-label={look.label}
      data-agent-face=""
    >
      <span className={classes.fill}>
        {look.picture === undefined ? (
          <AgentLogo
            look={{ ...look, label: undefined }}
            size={Math.round(size * 0.55)}
            color="currentColor"
          />
        ) : (
          <img src={look.picture} alt="" />
        )}
      </span>
      {cornerShown === null ? null : (
        <span
          className={classes.corner}
          style={{ ...agentStyle(cornerShown), width: badgeSize, height: badgeSize }}
        >
          <AgentLogo
            look={{ ...cornerShown, label: undefined }}
            size={Math.round(badgeSize * 0.62)}
            color="currentColor"
          />
        </span>
      )}
      {badgeShown === undefined || badgeShown === null ? null : (
        // On the page's color alone: the face's tint would otherwise carry into the badge.
        <span
          className={classes.corner}
          style={{ width: badgeSize, height: badgeSize, backgroundImage: "none" }}
        >
          {badgeShown}
        </span>
      )}
    </span>
  );
}
