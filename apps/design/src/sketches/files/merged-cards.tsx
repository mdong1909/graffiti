import { Mark } from "@graffiti/ui/Mark";
import { Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { SignatureIcon } from "@phosphor-icons/react";

import type { SketchInfo } from "../sketch";
import { FilesPage } from "./parts/files-page";

export const sketch: SketchInfo = {
  title: "Your turn, above the list",
  summary:
    "What waits for your signature stands apart above the list, each with its own Sign button. With nothing waiting, it’s only the list.",
  tradeOff:
    "A council member can sign without looking for anything, but the list starts lower while something waits.",
  alternativesFor: "Files and signing in one list",
  status: "proposed",
  order: 4,
};

export const Sketch = () => (
  <FilesPage
    renderLead={({ waiting, onOpen, onSign }) =>
      waiting.length > 0 && (
        <Stack gap="xs" component="section" aria-label="Waiting for your signature">
          <Title order={2} size="h5">
            Waiting for your signature
          </Title>
          {waiting.map(({ id, name, vendor }) => (
            <Paper key={id} withBorder radius="md" px="md" py="sm">
              <Group gap="sm" wrap="nowrap">
                <Mark icon={SignatureIcon} color="yellow" size="sm" />
                <Stack gap={0} miw={0} flex={1}>
                  <Text size="sm" fw={500} truncate>
                    {name}
                  </Text>
                  <Text size="xs" c="dimmed" truncate>
                    {vendor}
                  </Text>
                </Stack>
                <Button size="compact-sm" variant="default" onClick={() => onOpen(id)}>
                  Read
                </Button>
                <Button size="compact-sm" onClick={() => onSign(id)}>
                  Sign
                </Button>
              </Group>
            </Paper>
          ))}
        </Stack>
      )
    }
  />
);
