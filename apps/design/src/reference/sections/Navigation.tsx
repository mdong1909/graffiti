import { Stack, Tabs, Text } from "@mantine/core";

import { Demo, SectionHeader } from "../Reference.tsx";

export function Navigation() {
  return (
    <Stack gap="xl">
      <SectionHeader
        title="Navigation"
        description="Moving within a page. The sidebar, phone tab bar, and header are Graffiti’s own, in apps/design/src/app/client/."
      />

      <Demo title="Tabs">
        <Tabs defaultValue="transcript">
          <Tabs.List>
            <Tabs.Tab value="transcript">Transcript</Tabs.Tab>
            <Tabs.Tab value="tools">Tool calls</Tabs.Tab>
            <Tabs.Tab value="raw">Raw</Tabs.Tab>
            <Tabs.Tab value="disabled" disabled>
              Disabled
            </Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="transcript" pt="sm">
            <Text size="sm" c="dimmed">
              The transcript’s turns.
            </Text>
          </Tabs.Panel>
          <Tabs.Panel value="tools" pt="sm">
            <Text size="sm" c="dimmed">
              Every tool call.
            </Text>
          </Tabs.Panel>
          <Tabs.Panel value="raw" pt="sm">
            <Text size="sm" c="dimmed">
              The session file as uploaded.
            </Text>
          </Tabs.Panel>
        </Tabs>
      </Demo>
    </Stack>
  );
}
