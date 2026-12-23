import { Pending } from "@graffiti/ui/loading/Pending";
import { PlaceholderShape } from "@graffiti/ui/loading/Placeholder";
import { ReactionAddButton } from "@graffiti/ui/ReactionAddButton";
import { ActionIcon, CloseButton, Divider, Group } from "@mantine/core";
import { lazy, useMemo } from "react";

import { useCompanyEmoji } from "../../tools/emoji/useCompanyEmoji.ts";
import { ReactionEmoji } from "./ReactionEmoji.tsx";

// The whole emoji set loads when the picker first opens, not with every row that can react.
const CompanyEmojiPicker = lazy(() =>
  import("../../tools/people/CompanyEmojiPicker.tsx").then((module) => ({
    default: module.CompanyEmojiPicker,
  })),
);

/** Reached for when the company has few emoji of its own yet. */
const STANDARD = ["👍", "🎉", "❤️", "👀", "🙏", "😂"];

/** How many picks the quick row offers. */
const QUICK = 6;

/**
 * Graffiti's add button (`ReactionAddButton`): the company's most used emoji in a row, topped up
 * with a few standard ones, then the whole picker. Quiet until its row is hovered, unless
 * `always`. The picker closes on a pick, Escape, a click outside, or its close button.
 */
export function AddReactionButton({
  size,
  always = false,
  onPick,
}: {
  size: "xs" | "sm";
  always?: boolean;
  onPick: (emoji: string) => void;
}) {
  const { byShortcode, recordPick } = useCompanyEmoji();
  const quick = useMemo(() => {
    const popular = [
      ...new Map([...byShortcode.values()].map((entry) => [entry.id, entry])).values(),
    ]
      .sort((a, b) => b.uses - a.uses)
      .slice(0, 4)
      .map((entry) => `:${entry.name}:`);
    return [...popular, ...STANDARD].slice(0, QUICK);
  }, [byShortcode]);
  return (
    <ReactionAddButton size={size} always={always} onPick={onPick}>
      {({ pick, close }) => (
        <>
          <Group gap={2} px={4} pb={6} wrap="nowrap">
            {quick.map((emoji) => (
              <ActionIcon
                key={emoji}
                variant="subtle"
                color="gray"
                size={30}
                aria-label={emoji}
                onClick={() => {
                  if (byShortcode.has(emoji)) {
                    recordPick(emoji);
                  }
                  pick(emoji);
                }}
              >
                <ReactionEmoji emoji={emoji} size={20} />
              </ActionIcon>
            ))}
            <CloseButton size="sm" ml="auto" aria-label="Close" onClick={close} />
          </Group>
          <Divider mb={6} />
          {/* The picker counts its own picks. */}
          <Pending fallback={<PlaceholderShape width="100%" height={240} />} detail="none">
            <CompanyEmojiPicker selected={null} height={240} autoFocus onSelect={pick} />
          </Pending>
        </>
      )}
    </ReactionAddButton>
  );
}
