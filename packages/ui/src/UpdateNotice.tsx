import { CloseButton, Paper, Stack, Text } from "@mantine/core";
import { ArrowClockwiseIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { LoadingButton } from "./LoadingButton.tsx";
import { OverlayHeader } from "./OverlayHeader.tsx";

/**
 * Says that the app has a newer version than the page someone has open, with a button that loads it. It opens
 * on the header dialogs and floating panels have. It never refreshes by itself, because the page may hold something they haven't saved. The app places it on the screen.
 */
export function UpdateNotice({
  onRefresh,
  onDismiss,
}: {
  onRefresh: () => void;
  onDismiss: () => void;
}) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = () => {
    setIsRefreshing(true);
    onRefresh();
  };

  return (
    <Paper role="status" withBorder radius="lg" shadow="xl">
      <OverlayHeader
        leading={
          <ArrowClockwiseIcon size={16} color="var(--mantine-primary-color-filled)" aria-hidden />
        }
        title="A new version is available"
        close={<CloseButton size="sm" aria-label="Dismiss" onClick={onDismiss} />}
      />
      <Stack
        align="flex-start"
        gap="sm"
        px="var(--graffiti-overlay-padding)"
        pt={4}
        pb="var(--graffiti-overlay-padding)"
      >
        <Text size="sm" c="dimmed">
          Refresh the page to use it. Save anything you’re working on first.
        </Text>
        <LoadingButton
          size="xs"
          loading={isRefreshing}
          loadingLabel="Refreshing…"
          onClick={refresh}
        >
          Refresh
        </LoadingButton>
      </Stack>
    </Paper>
  );
}
