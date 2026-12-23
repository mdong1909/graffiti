import { Group, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";

import type { Action } from "./actions.ts";
import { ActionsButton } from "./ActionsButton.tsx";
import { ContextMenu } from "./ContextMenu.tsx";
import { permalinkMenu, PermalinkTime, rowTarget } from "./permalink.ts";
import type { Permalink } from "./permalink.ts";
import { TimePlace } from "./timePlace.ts";

/**
 * One thing that happened or applies, as a sentence that wraps instead of cutting off, with lines
 * under it saying why: what someone did and their note, or a limit with who set it. A mark leads;
 * anything at its `end` (who can read it), the time, and the ⋯ button sit at the right, on its first
 * line. For lists where the whole sentence is the point; a titled row whose summary may cut off is
 * `ListRow`, and a one-line catch-up list is `EventLine`. Drawn straight into a `Section` card,
 * which divides its rows.
 * Given `permalink` (from `usePermalink`), it carries the id, lights up when the address names it,
 * has Copy link first in its menu, and its `time` links to it.
 */
export function SentenceRow({
  mark,
  sentence,
  lines,
  end,
  time,
  actions,
  label,
  permalink,
}: {
  /** What kind of thing it is: a `Mark`. */
  mark: ReactNode;
  /** What happened, with its people and things linked. */
  sentence: ReactNode;
  /** Lines under the sentence, each a small icon and text: the rule, who set it, a note. */
  lines?: ReactNode | undefined;
  /** Before the time: small marks about the row, such as who can read it. */
  end?: ReactNode | undefined;
  /** `RelativeTime`. */
  time?: ReactNode | undefined;
  /** What can be done to the row, read when its menu opens: see `Action`. */
  actions: () => ReadonlyArray<Action>;
  /** What the row is, for its ⋯ button's name. */
  label?: string | undefined;
  /** Its link, from `usePermalink`. */
  permalink?: Permalink | null | undefined;
}) {
  const menu = permalinkMenu(permalink, actions) ?? actions;
  return (
    // The card divides its children, and the menu's area draws no box, so a plain one holds it.
    <div {...rowTarget(permalink)}>
      <ContextMenu actions={menu}>
        <Group
          wrap="nowrap"
          align="flex-start"
          gap="sm"
          px="var(--graffiti-card-padding)"
          py="var(--graffiti-row-padding-block)"
        >
          {mark}
          {/* As tall as the mark, so one line centers on it; anything taller starts at its top. */}
          <Stack gap={4} miw={0} justify="center" style={{ flex: 1, alignSelf: "stretch" }}>
            <Group wrap="nowrap" align="flex-start" gap="sm">
              {/* A pixel down, level with the taller ⋯ button's line. The page's pretty wrapping would
                  break a name early to fill out a short last line. */}
              <Text
                size="sm"
                component="div"
                miw={0}
                pt={1}
                style={{ flex: 1, textWrapStyle: "auto" }}
              >
                {sentence}
              </Text>
              <Group gap={8} wrap="nowrap" style={{ flex: "none" }}>
                {end}
                <Group gap={4} wrap="nowrap">
                  {time === undefined ? null : (
                    <Text span size="xs" c="dimmed">
                      <TimePlace value="column">
                        <PermalinkTime value={permalink?.href}>{time}</PermalinkTime>
                      </TimePlace>
                    </Text>
                  )}
                  <ActionsButton
                    actions={menu}
                    size="sm"
                    label={label === undefined ? undefined : `More for ${label}`}
                  />
                </Group>
              </Group>
            </Group>
            {lines}
          </Stack>
        </Group>
      </ContextMenu>
    </div>
  );
}
