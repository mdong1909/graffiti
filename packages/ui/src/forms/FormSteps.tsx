import { Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import type { ReactNode } from "react";

import { LoadingButton } from "../LoadingButton.tsx";

import classes from "./FormSteps.module.css";

type FormStepsProps = {
  /** The step shown, from 0. */
  step: number;
  /** How many there are, counting the last one that checks the answers. */
  count: number;
  /** What the step asks, "When does it close?". */
  title: string;
  /** The main button's label: "Continue" until the last step, which names what it does. */
  action?: string;
  /** What it says while `isSubmitting`. */
  loadingLabel?: string;
  isSubmitting?: boolean;
  onBack: () => void;
  /** Continue was pressed, or Enter. Go to the next step only once this one's answers are good. */
  onContinue: () => void;
  /** The step's fields, or an `AnswerReview` on the last. */
  children: ReactNode;
};

/** A form asked one question group at a time, with a bar of how far along it is. */
export const FormSteps = ({
  step,
  count,
  title,
  action = "Continue",
  loadingLabel = "Saving…",
  isSubmitting = false,
  onBack,
  onContinue,
  children,
}: FormStepsProps) => (
  <Paper
    withBorder
    radius="lg"
    p="lg"
    component="form"
    noValidate
    onSubmit={(event) => {
      event.preventDefault();
      onContinue();
    }}
  >
    <Stack gap="lg">
      <Stack gap={8}>
        <div className={classes.progress} aria-hidden>
          {Array.from({ length: count }, (_, index) => (
            <span key={index} data-reached={index <= step || undefined} />
          ))}
        </div>
        <Text size="xs" c="dimmed">
          Step {step + 1} of {count}
        </Text>
        <Title order={2} size="h3">
          {title}
        </Title>
      </Stack>

      {children}

      <Group justify="space-between">
        <Button
          variant="subtle"
          color="gray"
          disabled={step === 0 || isSubmitting}
          onClick={onBack}
        >
          Back
        </Button>
        <LoadingButton type="submit" loading={isSubmitting} loadingLabel={loadingLabel}>
          {action}
        </LoadingButton>
      </Group>
    </Stack>
  </Paper>
);
