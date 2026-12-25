import { CopyButton } from "@graffiti/ui/CopyButton";
import { Section } from "@graffiti/ui/Section";
import { Group, Stack, Text, Textarea, UnstyledButton } from "@mantine/core";
import { useLocalStorage } from "@mantine/hooks";
import { useState } from "react";

import { PageColumn } from "../components/page-column";
import { FlowViewer } from "./flow-viewer";
import type { OpenPicture } from "./flow-viewer";
import { formatFlowComments, getFlowPictureSrc, getFlowStages } from "./user-flow";
import type { FlowComments, FlowDevice, NumberedScreen, UserFlow } from "./user-flow";

import classes from "./flow-gallery.module.css";

const DEVICES: ReadonlyArray<FlowDevice> = ["desktop", "phone"];

/** Every screen of a flow at both sizes, with a comment under each and one button to copy them all. */
export const FlowGallery = ({ flow }: { flow: UserFlow }) => {
  const [comments, setComments] = useLocalStorage<FlowComments>({
    key: `flow-comments-${flow.slug}`,
    defaultValue: {},
  });

  const [picture, setPicture] = useState<OpenPicture | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const stages = getFlowStages(flow);
  const copyText = formatFlowComments(flow, comments);

  const onOpen = (next: OpenPicture) => {
    setPicture(next);
    setIsOpen(true);
  };

  const onComment = (file: string, comment: string) =>
    setComments((current) => ({
      ...current,
      [file]: comment,
    }));

  return (
    <PageColumn
      title={flow.title}
      description="Click a picture to enlarge it. Comments stay in this browser until you copy them."
      size={1280}
    >
      <Group className={classes.toolbar} data-has-comments={Boolean(copyText) || undefined}>
        {copyText ? (
          <CopyButton withText label="Copy comments" value={copyText} />
        ) : (
          <Text size="sm" c="dimmed">
            No comments yet
          </Text>
        )}
      </Group>

      {stages.map((stage) => (
        <Section
          key={stage.letter}
          title={`${stage.letter}. ${stage.title}`}
          description={stage.description}
        >
          <Stack gap={36}>
            {stage.screens.map((screen) => (
              <ScreenRow
                key={screen.file}
                slug={flow.slug}
                screen={screen}
                comment={comments[screen.file] ?? ""}
                onComment={(comment) => onComment(screen.file, comment)}
                onOpen={(device) => onOpen({ file: screen.file, device })}
              />
            ))}
          </Stack>
        </Section>
      ))}

      <FlowViewer
        slug={flow.slug}
        screens={stages.flatMap(({ screens }) => screens)}
        opened={isOpen}
        picture={picture}
        onChange={setPicture}
        onClose={() => setIsOpen(false)}
      />
    </PageColumn>
  );
};

type ScreenRowProps = {
  slug: string;
  screen: NumberedScreen;
  comment: string;
  onComment: (comment: string) => void;
  onOpen: (device: FlowDevice) => void;
};

const ScreenRow = ({ slug, screen, comment, onComment, onOpen }: ScreenRowProps) => {
  const { id, file, label } = screen;

  return (
    <Stack gap="xs">
      <Text size="sm">
        <Text span fw={600} inherit>
          {id}
        </Text>{" "}
        {label}
      </Text>
      <div className={classes.pictures}>
        {DEVICES.map((device) => (
          <UnstyledButton
            key={device}
            className={classes.picture}
            data-device={device}
            aria-label={`Enlarge ${id} on ${device}`}
            onClick={() => onOpen(device)}
          >
            <img
              src={getFlowPictureSrc(slug, file, device)}
              alt={`${label}, ${device}`}
              loading="lazy"
            />
          </UnstyledButton>
        ))}
      </div>
      <Textarea
        aria-label={`Comment on ${id}`}
        placeholder={`Comment on ${id}`}
        autosize
        minRows={1}
        value={comment}
        onChange={(event) => onComment(event.currentTarget.value)}
      />
    </Stack>
  );
};
