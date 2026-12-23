import type { ReactionGroup, Reactor } from "@graffiti/shared/reactions.ts";
import { ReactionChips as SharedReactionChips } from "@graffiti/ui/ReactionChips";
import type { ReactionAddPlacement } from "@graffiti/ui/ReactionChips";

import type { PersonLike, PersonRef } from "../identity/person.ts";
import { PersonAvatar } from "../identity/PersonAvatar.tsx";
import { PersonName } from "../identity/PersonName.tsx";
import { AddReactionButton } from "./AddReactionButton.tsx";
import { ReactionEmoji } from "./ReactionEmoji.tsx";

/**
 * What `ReactionRow` draws, given its groups: `@graffiti/ui`'s chips with the company's emoji,
 * people's photos and names, and Graffiti's add button where `addAt` says. Use `ReactionRow` in a
 * page; this is for when the reactions come from somewhere else, like a demo.
 */
export function ReactionChips({
  groups,
  people,
  viewer,
  size = "sm",
  addAt = "after",
  always = false,
  error = null,
  onToggle,
}: {
  groups: ReadonlyArray<ReactionGroup>;
  /**
   * Everyone in `groups` and the viewer, by lowercase username: a `Person` ref carrying
   * `PersonAvatarView` and `PersonNameView`, or plain data in a demo.
   */
  people: ReadonlyMap<string, PersonRef | PersonLike>;
  viewer: string | null;
  size?: "xs" | "sm" | undefined;
  addAt?: ReactionAddPlacement | undefined;
  /** Shows the add button even when nothing is hovered. */
  always?: boolean;
  error?: string | null;
  onToggle: (emoji: string) => void;
}) {
  // The shared chips hand each person back as a plain `Reactor`; this finds their record. They're
  // always among `groups` or the viewer, which is where the chips got them.
  const resolved = (person: Reactor): PersonRef | PersonLike => {
    const found = people.get(person.username.toLowerCase());
    if (!found) {
      throw new Error(`${person.username} isn't among these reactions.`);
    }
    return found;
  };
  return (
    <SharedReactionChips
      groups={groups}
      viewer={viewer}
      size={size}
      addAt={addAt}
      always={always}
      error={error}
      onToggle={onToggle}
      renderEmoji={(emoji, px) => <ReactionEmoji emoji={emoji} size={px} />}
      renderAvatar={(person, px) => (
        <PersonAvatar
          person={resolved(person)}
          size={px}
          linked={false}
          presence={false}
          emoji={false}
        />
      )}
      renderPerson={(person, label) => (
        <PersonName person={resolved(person)} size="sm" avatar hoverCard={false} c="inherit">
          {label}
        </PersonName>
      )}
      add={(options) => (
        <AddReactionButton
          size={size}
          always={options.always}
          onPick={(emoji) => {
            // Picking one you've used already leaves it on.
            if (!groups.some((group) => group.emoji === emoji && group.mine)) {
              onToggle(emoji);
            }
          }}
        />
      )}
    />
  );
}
