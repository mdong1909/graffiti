import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { Button, List, Stack, Text, Title } from "@mantine/core";

import { LoadingButton } from "../LoadingButton.tsx";
import { Notice } from "../Notice.tsx";

/** Asks someone to let an AI app read as them: what it gets, where that goes, and who sees that it did. */
export const AllowAiApp = ({
  appName,
  destination,
  person,
  onAnswer,
}: {
  /** What the app calls itself. */
  appName: string;
  /** Where the answer goes: a website, or an app on their computer. */
  destination: string;
  /** Who is signed in. */
  person: string;
  /** Resolves to why it didn't work, or nothing when the person is on their way back to the app. */
  onAnswer: (isAllowed: boolean) => Promise<PendingActionOutcome>;
}) => {
  const allow = usePendingAction(async () => await onAnswer(true));
  const refuse = usePendingAction(async () => await onAnswer(false));
  const isPending = allow.pending || refuse.pending;
  const error = allow.error ?? refuse.error;

  return (
    <Stack gap="md">
      <Stack gap="xs">
        <Title order={1} size="h2">
          Let {appName} read Graffiti as you?
        </Title>
        <Text c="dimmed" size="sm">
          Signed in as {person}.
        </Text>
      </Stack>

      <List size="sm" spacing="xs" listStyleType="disc">
        <List.Item>
          It can read every file, issue and update you can. It can’t change anything.
        </List.Item>
        <List.Item>
          What it reads goes to the company that runs the app. Phone numbers and email addresses
          kept in Graffiti are left out, but ones written inside a document aren’t.
        </List.Item>
        <List.Item>The estate’s admins can see which files and issues it opened.</List.Item>
        <List.Item>
          It stops after 30 days without use, and asks you again after 90 days. You can disconnect
          it in your settings at any time.
        </List.Item>
      </List>

      <Notice tone="warning" title={`This connects ${destination}`}>
        The app chose its own name, and we can’t check it. Go on only if you started this from your
        AI app just now.
      </Notice>

      {error && <Notice tone="danger">{error}</Notice>}

      <LoadingButton
        size="md"
        loading={allow.pending}
        loadingLabel="Connecting…"
        disabled={isPending}
        onClick={() => allow.run()}
      >
        Allow
      </LoadingButton>
      <Button variant="subtle" color="gray" disabled={isPending} onClick={() => refuse.run()}>
        Don’t allow
      </Button>
    </Stack>
  );
};
