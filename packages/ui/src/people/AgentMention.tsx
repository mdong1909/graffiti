import type { AgentLook } from "@graffiti/shared/agentLook.ts";

import { agentStyle } from "./agent.ts";
import { AgentLogo } from "./AgentLogo.tsx";

import classes from "./Agent.module.css";

/**
 * An agent named with @ in a message or the composer: its logo (or its role's picture), then "@"
 * and its name, on its own tint. Nothing else: its card says the rest. People's mentions stay blue
 * (`PersonMention`), so a tinted mention is always an agent's.
 *
 * ```tsx
 * <AgentMention name="Opus 5.5" look={opus} /> reproduce it in the playground.
 * ```
 */
export function AgentMention({ name, look }: { name: string; look: AgentLook }) {
  return (
    <span className={classes.mention} style={agentStyle(look)} data-agent-mention="">
      {look.picture === undefined && look.icon === undefined && look.letter !== undefined ? (
        <span className={classes.mentionLetter} aria-hidden>
          {look.letter}
        </span>
      ) : (
        <span className={classes.mentionLogo} aria-hidden>
          {look.picture === undefined ? (
            <AgentLogo look={{ ...look, label: undefined }} size={14} color="currentColor" />
          ) : (
            <img src={look.picture} alt="" />
          )}
        </span>
      )}
      @{name}
    </span>
  );
}
