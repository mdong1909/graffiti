import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { ReactionGroup } from "@graffiti/shared/reactions.ts";
import { ActionIcon, Group } from "@mantine/core";

import { ReactionAddButton } from "./ReactionAddButton.tsx";
import { ReactionChips } from "./ReactionChips.tsx";

export type EmojiReactionsProps = {
  groups: ReadonlyArray<ReactionGroup>;
  /** The viewer's username. */
  viewer: string;
  /** What can be reacted with. */
  emoji: ReadonlyArray<string>;
  /** Adds the viewer's reaction, or takes it back. Resolves to why it didn't work. */
  onReact: (emoji: string) => Promise<PendingActionOutcome>;
  size: "xs" | "sm";
};

/** Reactions with a few emoji to pick from: a chip for each one given, then the button that adds one. */
export function EmojiReactions({ groups, viewer, emoji, onReact, size }: EmojiReactionsProps) {
  const reacting = usePendingAction(onReact, { repeat: "overlap" });

  return (
    <ReactionChips
      groups={groups}
      viewer={viewer}
      size={size}
      variant="pill"
      always
      error={reacting.error}
      onToggle={reacting.run}
      add={() => (
        <ReactionAddButton size={size} always onPick={reacting.run}>
          {({ pick }) => (
            <Group gap={2}>
              {emoji.map((each) => (
                <ActionIcon
                  key={each}
                  variant="subtle"
                  color="gray"
                  size="lg"
                  fz="lg"
                  aria-label={`React with ${each}`}
                  onClick={() => pick(each)}
                >
                  {each}
                </ActionIcon>
              ))}
            </Group>
          )}
        </ReactionAddButton>
      )}
    />
  );
}
