import { Anchor, Text } from "@mantine/core";
import type { ReactNode } from "react";

import { Section } from "../Section.tsx";

import classes from "./AnswerReview.module.css";

type AnswerReviewProps = {
  answers: ReadonlyArray<{
    label: string;
    value: ReactNode;
    /** Goes back to where it was asked. */
    onChange: () => void;
  }>;
};

/** Every answer read back before a form is sent, each with a way to change it. */
export const AnswerReview = ({ answers }: AnswerReviewProps) => (
  <Section card>
    {answers.map(({ label, value, onChange }) => (
      <div key={label} className={classes.answer}>
        <div>
          <Text size="xs" c="dimmed">
            {label}
          </Text>
          <Text size="sm">{value}</Text>
        </div>
        <Anchor
          component="button"
          type="button"
          size="sm"
          aria-label={`Change ${label}`}
          onClick={onChange}
        >
          Change
        </Anchor>
      </div>
    ))}
  </Section>
);
