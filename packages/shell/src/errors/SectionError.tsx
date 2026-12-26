import type { PartRetry } from "@graffiti/client/errors/usePartRetry.ts";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Mark } from "@graffiti/ui/Mark";
import { Button, Group, Paper, Stack, Text } from "@mantine/core";
import { ArrowClockwise, MegaphoneSimple, WarningCircle } from "@phosphor-icons/react";

import { CopyDebugDetails } from "./CopyDebugDetails.tsx";

import classes from "./SectionError.module.css";

/**
 * What a section that failed shows in place of its content, under its own heading: the page
 * error screen's red `Mark`, smaller, so both read as the same kind of failure; what failed, by
 * name; that the rest of the page still works, and the reference; the message, in development
 * only; and the page screen's actions, compact, with Report this on a row of its own on a phone. `SectionFailure` draws it for a failure a boundary caught.
 */
export function SectionError({
  name,
  reference,
  detail,
  debugText,
  retry,
  onReport,
}: {
  /** The section, as its heading reads: "Incidents". */
  name: string;
  reference: string | null;
  /** Development only: the error's message. */
  detail?: string | null | undefined;
  debugText?: (() => Promise<string>) | undefined;
  retry?: PartRetry | undefined;
  /** Opens the app's way to report it (`ErrorReporting`'s `onReport`). */
  onReport?: (() => void) | undefined;
}) {
  return (
    <Paper withBorder radius="lg" py="sm" px="var(--graffiti-card-padding)" role="alert">
      <Group gap="sm" align="flex-start" wrap="nowrap">
        <Mark color="red" icon={WarningCircle} />
        <Stack gap={8} flex={1} miw={0}>
          <Stack gap={4}>
            <Text size="sm" fw={600} lh={1.4}>
              {name} couldn’t load
            </Text>
            <Text size="xs" lh="md" c="dimmed">
              <span className={classes.chrome}>The rest of the page is fine.</span>
              {reference && (
                <>
                  <span className={classes.chrome}> Reference: </span>
                  <code className={classes.reference}>{reference}</code>
                </>
              )}
            </Text>
            {detail && (
              <Text size="xs" ff="monospace" style={{ overflowWrap: "anywhere" }}>
                {detail}
              </Text>
            )}
          </Stack>
          {(retry || debugText || onReport) && (
            <Group gap={6}>
              {retry && (
                <LoadingButton
                  size="compact-xs"
                  onClick={() => void retry.retry()}
                  loading={retry.retrying}
                  loadingLabel="Retrying…"
                  leftSection={<ArrowClockwise size={12} weight="bold" />}
                >
                  Try again
                </LoadingButton>
              )}
              {debugText && <CopyDebugDetails text={debugText} size="compact-xs" />}
              {onReport && (
                <Button
                  className={classes.report}
                  size="compact-xs"
                  variant="subtle"
                  onClick={onReport}
                  leftSection={<MegaphoneSimple size={12} weight="bold" />}
                >
                  Report this
                </Button>
              )}
            </Group>
          )}
        </Stack>
      </Group>
    </Paper>
  );
}
