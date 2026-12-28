import { Text } from "@mantine/core";
import { TagIcon } from "@phosphor-icons/react";

import { MoreTags, SuggestedTag, TagChip } from "./TagChip.tsx";
import type { NamedTag } from "./TagChip.tsx";

import classes from "./TileTags.module.css";

type TileTagsProps = {
  tags: ReadonlyArray<NamedTag>;
  /** The ones the AI isn't sure of, after the others. */
  suggested?: ReadonlyArray<NamedTag>;
};

/** A `FileTile`'s tags on one line, then how many don't fit. Pointing at the tile shows them all, over the tile below it. */
export const TileTags = ({ tags, suggested = [] }: TileTagsProps) => {
  const all = [...tags, ...suggested];
  const names = all.map(({ name }) => name);
  const shownCount = countThatFit(names);
  const hidden = names.slice(shownCount);

  if (all.length === 0) {
    return (
      <span className={classes.none}>
        <TagIcon size={14} />
        <Text size="xs">No tags</Text>
      </span>
    );
  }

  return (
    <div className={classes.tags} data-has-more={hidden.length > 0 || undefined}>
      {all.map((tag, index) => (
        <span key={tag.name} className={classes.tag} data-extra={index >= shownCount || undefined}>
          {index < tags.length ? (
            <TagChip {...tag} size="xs" />
          ) : (
            <SuggestedTag {...tag} size="xs" />
          )}
        </span>
      ))}
      {hidden.length > 0 && (
        <span className={classes.count}>
          <MoreTags names={hidden} />
        </span>
      )}
    </div>
  );
};

// About how many letters fit on the narrowest tile. Counted, not measured, so the server draws the same tags.
const ROOM = 24;
// What a chip's padding and the gap after it take, in letters.
const CHIP = 4;

/** At least one, which is cut short when it's too long by itself. */
export const countThatFit = (names: ReadonlyArray<string>) => {
  let used = 0;

  for (const [index, name] of names.entries()) {
    used += name.length + (index === 0 ? 0 : CHIP);

    if (index > 0 && used > ROOM) {
      return index;
    }
  }

  return names.length;
};
