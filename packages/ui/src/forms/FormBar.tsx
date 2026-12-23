import { Button, Group, Text } from "@mantine/core";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import classes from "./FormBar.module.css";

export type FormProblem = {
  /** The `name` of the field to fix. */
  name: string;
  message: string;
};

type FormBarProps = {
  /** How it's going, "2 of 4 parts filled in". Problems take its place. */
  status: ReactNode;
  /** What's left to fix, in the order of the fields. */
  problems?: ReadonlyArray<FormProblem>;
  /** The buttons, at size `xs`. */
  children: ReactNode;
};

/**
 * How a form is going and its buttons, in view while it scrolls. Put it last inside the `<form>`. With
 * problems, it counts them and goes to each field in turn.
 */
export const FormBar = ({ status, problems = [], children }: FormBarProps) => {
  const bar = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const form = bar.current?.closest("form");

    const onFocus = (event: FocusEvent) => {
      const name = event.target instanceof Element && event.target.getAttribute("name");

      if (name) {
        setCurrent(name);
      }
    };

    form?.addEventListener("focusin", onFocus);

    return () => form?.removeEventListener("focusin", onFocus);
  }, []);

  const next = problems[problems.findIndex(({ name }) => name === current) + 1] ?? problems[0];

  return (
    <div ref={bar} className={classes.bar}>
      <div className={classes.status} role="status">
        {next ? (
          <>
            <Text size="sm" fw={600} c="var(--mantine-color-error)">
              {problems.length === 1 ? "1 thing to fix" : `${problems.length} things to fix`}
            </Text>
            <Text size="xs" c="dimmed">
              Next: {next.message}
            </Text>
          </>
        ) : (
          <Text size="sm" c="dimmed">
            {status}
          </Text>
        )}
      </div>
      <Group gap={8}>
        {next && (
          <Button
            variant="default"
            size="xs"
            rightSection={<ArrowRightIcon size={14} />}
            onClick={() => focusField(bar.current?.closest("form"), next.name)}
          >
            Go to it
          </Button>
        )}
        {children}
      </Group>
    </div>
  );
};

/** Puts the cursor in a form's field, by its name: the first problem's, when a form can't be sent. */
export const focusField = (form: HTMLFormElement | null | undefined, name: string) =>
  form?.querySelector<HTMLElement>(`[name="${CSS.escape(name)}"]`)?.focus();
