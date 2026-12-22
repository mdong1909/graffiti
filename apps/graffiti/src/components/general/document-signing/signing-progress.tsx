import { Progress, Stack, Text } from "@mantine/core";

type SigningProgressProps = {
  /** Fields the recipient still has to fill in. */
  remaining: number;
  /** Fields the recipient has to fill in, done or not. */
  required: number;
  /** Leaves out the count under the line, for a place that already says it. */
  hideCount?: boolean;
};

/**
 * How far the recipient is through their fields: a quiet line that fills as they go, and the count
 * still to do under it. Fields are filled in any order, so it's a line rather than numbered steps.
 */
export const SigningProgress = ({
  remaining,
  required,
  hideCount = false,
}: SigningProgressProps) => {
  const value = required === 0 ? 100 : Math.max(0, 100 - (100 / required) * remaining);

  return (
    <Stack gap={6}>
      <Progress
        value={value}
        size={4}
        radius="xl"
        transitionDuration={300}
        aria-label="Signing progress"
      />

      {!hideCount && (
        <Text size="xs" c="dimmed">
          {formatFieldsRemaining(remaining)}
        </Text>
      )}
    </Stack>
  );
};

export const formatFieldsRemaining = (count: number) =>
  count === 1 ? "1 Field Remaining" : `${count} Fields Remaining`;
