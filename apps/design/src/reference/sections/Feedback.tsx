import "@mantine/core/styles/Notification.layer.css";
import { UpdateNotice } from "@graffiti/ui/UpdateNotice";
import { Alert, Notification, SimpleGrid, Stack } from "@mantine/core";

import { Demo, SectionHeader } from "../Reference.tsx";

export function Feedback() {
  return (
    <Stack gap="xl">
      <SectionHeader
        title="Feedback"
        description="Alerts and notifications. Spinners and loading states are under Loading."
      />

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="xl">
        <Demo title="Alerts">
          <Alert title="Heads up">The default alert uses the brand color.</Alert>
          <Alert color="green" title="Uploaded">
            Your transcript is ready to share.
          </Alert>
          <Alert color="yellow" title="Large file">
            Uploads over 50 MB are truncated.
          </Alert>
          <Alert color="red" title="Upload failed" withCloseButton>
            The file is not a valid session log.
          </Alert>
          <Alert variant="outline" color="gray" title="Outline">
            A quieter, neutral variant.
          </Alert>
        </Demo>

        <Demo title="Notifications">
          <Notification title="Link copied" withBorder>
            Anyone with the link can read this transcript.
          </Notification>
          <Notification color="red" title="Couldn’t save" withBorder>
            Check your connection and try again.
          </Notification>
          <Notification loading title="Uploading session.jsonl" withBorder withCloseButton={false}>
            12 MB
          </Notification>
        </Demo>

        <Demo title="A new version of the app">
          <UpdateNotice onRefresh={() => {}} onDismiss={() => {}} />
        </Demo>
      </SimpleGrid>
    </Stack>
  );
}
