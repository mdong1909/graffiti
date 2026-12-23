import { ActionIcon, Text } from "@mantine/core";
import { CrosshairIcon, XIcon } from "@phosphor-icons/react";

import classes from "./Composer.module.css";

/** The section a feedback points at: "About Activity #activity", removable in the composer. */
export function FeedbackAboutChip({
  section,
  onRemove,
}: {
  section: { anchor: string; title: string };
  onRemove?: (() => void) | undefined;
}) {
  return (
    <span className={classes.about} data-removable={onRemove ? true : undefined}>
      <CrosshairIcon size={12} aria-hidden />
      <span>
        About <b>{section.title}</b>
      </span>
      <Text span size="xs" c="dimmed">
        #{section.anchor}
      </Text>
      {onRemove && (
        <ActionIcon
          size="xs"
          variant="subtle"
          color="gray"
          aria-label="Don’t point at this section"
          onClick={onRemove}
        >
          <XIcon size={10} />
        </ActionIcon>
      )}
    </span>
  );
}
