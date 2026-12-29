import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { Button, Group, Stack, Text } from "@mantine/core";
import { CheckCircleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { ClipPicture } from "./camera-picture";
import { findCamera, MOMENT_KINDS } from "./cameras";
import type { Moment } from "./cameras";

type MomentRowsProps = {
  moments: ReadonlyArray<Moment>;
  onOpen: (moment: Moment) => void;
};

/** What the cameras noticed, a line each. */
export const MomentRows = ({ moments, onOpen }: MomentRowsProps) =>
  moments.length === 0 ? (
    <EmptyNote bordered icon={CheckCircleIcon} color="positive">
      Nothing noticed here today
    </EmptyNote>
  ) : (
    <RowList bordered>
      {moments.map((moment) => (
        <ListRow
          key={moment.id}
          title={moment.title}
          summary={findCamera(moment.cameraId)?.name}
          time={moment.time}
          end={<MomentBadge moment={moment} />}
          onClick={() => onOpen(moment)}
        />
      ))}
    </RowList>
  );

export const MomentBadge = ({ moment: { kind } }: { moment: Moment }) => (
  <Badge size="xs" tone={MOMENT_KINDS[kind].tone}>
    {MOMENT_KINDS[kind].name}
  </Badge>
);

/** A moment's clip, what the AI saw in it, and what someone can do about it. */
export const MomentDetails = ({ moment }: { moment: Moment }) => {
  const [answer, setAnswer] = useState<string | null>(null);
  const camera = findCamera(moment.cameraId);

  return (
    camera && (
      <Stack gap="sm">
        <ClipPicture moment={moment} camera={camera} />
        <Group gap="xs">
          <MomentBadge moment={moment} />
          <Text size="sm" c="dimmed">
            {camera.name}, today at {moment.time}
          </Text>
        </Group>
        <Text size="sm">{moment.detail}</Text>
        {answer === null ? (
          <Group gap="xs">
            <Button size="xs" onClick={() => setAnswer("Issue drafted. Nothing is posted yet.")}>
              Draft issue
            </Button>
            {moment.clipLength !== null && (
              <Button size="xs" variant="default" onClick={() => setAnswer("Clip kept.")}>
                Keep clip
              </Button>
            )}
            <Button
              size="xs"
              variant="subtle"
              onClick={() => setAnswer("Marked as not a problem.")}
            >
              Not a problem
            </Button>
          </Group>
        ) : (
          <Text size="sm" role="status">
            {answer}
          </Text>
        )}
        <Text size="xs" c="dimmed">
          Noticed by AI, which can be wrong. Clips are deleted after 30 days unless kept.
        </Text>
      </Stack>
    )
  );
};
