import { useConversationSlots } from "@graffiti/client/conversations/slots.ts";
import { Box, Button, Group, Stack, Text } from "@mantine/core";
import { useEffect, useState } from "react";

import { PlaceholderShape, PlaceholderText } from "../loading/Placeholder.tsx";
import { COMPOSER_HEIGHT } from "./CommentComposer.tsx";
import { SubjectAudience } from "./SubjectAudience.tsx";

import classes from "./Conversation.module.css";

/** How long a conversation may take before comment placeholders show, so an empty one never flashes them. */
const COMMENTS_LATE_MS = 600;

/**
 * A conversation while it loads, laid out as it will be: the composer with your face for real,
 * and, only once the wait passes `COMMENTS_LATE_MS`, two comment-shaped placeholders, since most
 * conversations answer sooner and many are empty. `audience` is the thread's own (`ConversationThread`).
 */
export function ConversationSkeleton({ audience }: { audience?: string | undefined } = {}) {
  const { viewer, Avatar } = useConversationSlots();
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), COMMENTS_LATE_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Stack gap="var(--graffiti-section-heading-gap)">
      {viewer && (
        <Stack gap={6} aria-hidden>
          <Group gap="sm" wrap="nowrap" align="flex-start">
            <Avatar person={viewer} size={32} linked={false} />
            <Box flex={1} miw={0}>
              <PlaceholderShape width="100%" height={COMPOSER_HEIGHT + 2} />
            </Box>
          </Group>
          <Group justify="space-between" wrap="nowrap" className={classes.composerFooter}>
            <Group gap={6} wrap="nowrap">
              <Box w={24} h={24} />
              <SubjectAudience label={audience} />
            </Group>
            <Button size="compact-sm" disabled>
              Post
            </Button>
          </Group>
        </Stack>
      )}
      {late && (
        <Stack gap={0} aria-hidden>
          <CommentSkeleton lines={["100%", "60%"]} />
          <CommentSkeleton lines={["85%"]} />
        </Stack>
      )}
    </Stack>
  );
}

/** One comment still to come: a face, a name, and its text. */
function CommentSkeleton({ lines }: { lines: ReadonlyArray<string> }) {
  return (
    <div className={classes.comment}>
      <div className={classes.commentRow}>
        <PlaceholderShape width={32} />
        <Stack gap={4} className={classes.content}>
          <Text size="sm" fw={500}>
            <PlaceholderText width={120} />
          </Text>
          <Text size="sm">
            {lines.map((width) => (
              <PlaceholderText key={width} width={width} />
            ))}
          </Text>
        </Stack>
      </div>
    </div>
  );
}
