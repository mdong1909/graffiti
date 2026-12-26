import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { ActionIcon, Button, Group, Loader, Paper, Stack, Text, TextInput } from "@mantine/core";
import { DownloadSimpleIcon, PaperPlaneTiltIcon, TrashIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";

import { PageColumn } from "../../components/page-column";
import type { SketchInfo } from "../sketch";

import classes from "./loading-button.module.css";

export const sketch: SketchInfo = {
  title: "Loading button",
  summary: "The logo’s tree sways before the button’s words, which say what it’s doing.",
  tradeOff: "It leaves out the logo’s arch, which has no room at this size.",
  status: "mirror",
  order: 10,
};

export const Sketch = () => (
  <PageColumn
    title="Loading button"
    description="Every button here is working. Press the ones under “Try it” to see one start and stop."
  >
    <Stack gap="xl">
      <Example label="Close up">
        <Group gap="xl">
          <Loader size={64} className={classes.closeUp} />
          <Button size="xl" loading>
            Saving…
          </Button>
        </Group>
      </Example>

      <Example label="Try it">
        <Group>
          <TryButton icon={<PaperPlaneTiltIcon size={16} />} loadingLabel="Sending…">
            Send for signature
          </TryButton>
          <TryButton variant="default" loadingLabel="Saving…">
            Save changes
          </TryButton>
        </Group>
      </Example>

      <Example label="In a form">
        <Paper withBorder p="lg" maw={420}>
          <Stack>
            <TextInput label="Name" defaultValue="Namey McFakerson" disabled />
            <Group justify="flex-end" gap="xs">
              <Button variant="default" disabled>
                Cancel
              </Button>
              <Button loading>Saving…</Button>
            </Group>
          </Stack>
        </Paper>
      </Example>

      <Example label="Sizes">
        <Group>
          {SIZES.map((size) => (
            <Button key={size} size={size} loading>
              Saving…
            </Button>
          ))}
        </Group>
      </Example>

      <Example label="Kinds">
        <Group>
          <Button variant="default" loading leftSection={<DownloadSimpleIcon size={16} />}>
            Downloading…
          </Button>
          <Button variant="light" loading>
            Inviting…
          </Button>
          <Button variant="subtle" loading>
            Sending…
          </Button>
          <Button color="red" loading leftSection={<TrashIcon size={16} />}>
            Deleting…
          </Button>
          <ActionIcon variant="default" size="lg" loading aria-label="Download">
            <DownloadSimpleIcon size={18} />
          </ActionIcon>
        </Group>
      </Example>
    </Stack>
  </PageColumn>
);

const Example = ({ label, children }: { label: string; children: ReactNode }) => (
  <Stack gap="xs">
    <Text size="sm" c="dimmed">
      {label}
    </Text>
    {children}
  </Stack>
);

const TryButton = ({
  icon,
  variant,
  loadingLabel,
  children,
}: {
  icon?: ReactNode;
  variant?: string;
  loadingLabel: string;
  children: ReactNode;
}) => {
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      return;
    }

    const timer = setTimeout(() => setIsLoading(false), 3000);
    return () => clearTimeout(timer);
  }, [isLoading]);

  return (
    <LoadingButton
      variant={variant}
      leftSection={icon}
      loading={isLoading}
      loadingLabel={loadingLabel}
      onClick={() => setIsLoading(true)}
    >
      {children}
    </LoadingButton>
  );
};

const SIZES = ["xs", "sm", "md", "lg"] as const;
