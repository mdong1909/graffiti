import { EmptyState, Group, Loader, Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { Mark } from "./mark";
import type { MarkColor } from "./mark";

import classes from "./centered-page.module.css";

type StatusPageProps = {
  /** What happened, drawn large and duotone in a `Mark`. */
  icon: Icon;
  /** Gray for a fact, yellow for a refusal, red for a failure, `positive` for something done. */
  color?: MarkColor;
  /** A spinner in the mark's place, while the page waits on something running. */
  isRunning?: boolean;
  /** A short line between the mark and the title: what the page is about, such as a document's name. */
  eyebrow?: ReactNode;
  title: ReactNode;
  /** The next steps: small buttons or links, the main one first. */
  actions?: ReactNode;
  /** Under the actions, set apart: a note, or a form such as signing up. */
  footer?: ReactNode;
  /** `alert` for a failure, so it's announced; `status` for news. */
  role?: "alert" | "status";
  "data-testid"?: string;
  /** The message under the title: a sentence, or paragraphs of their own. */
  children?: ReactNode;
};

/**
 * A whole page that says where things stand, as gravity's error view does: a large mark, a title,
 * the message and what to do next, centered under the header. For a page with nothing else to show,
 * such as a link that has expired or a document that's done.
 */
export const StatusPage = ({
  icon,
  color = "gray",
  isRunning = false,
  eyebrow,
  title,
  actions,
  footer,
  role,
  "data-testid": testId,
  children,
}: StatusPageProps) => {
  return (
    <CenteredPage>
      <EmptyState
        role={role}
        vars={SPACE_BY_ITEM}
        styles={FULL_WIDTH_BODY}
        className={classes.status}
        data-testid={testId}
      >
        {isRunning ? (
          <Mark color={color} size="lg" className={classes.mark}>
            <Loader size={24} color="currentColor" />
          </Mark>
        ) : (
          <Mark color={color} icon={icon} size="lg" className={classes.mark} />
        )}

        {eyebrow && <div className={classes.eyebrow}>{eyebrow}</div>}

        <EmptyState.Title
          order={1}
          fz="xl"
          lh={1.25}
          c="var(--mantine-color-text)"
          className={classes.title}
        >
          {title}
        </EmptyState.Title>

        {children && (
          <Text
            component={typeof children === "string" ? "p" : "div"}
            size="sm"
            c="dimmed"
            className={classes.message}
          >
            {children}
          </Text>
        )}

        {actions && (
          <Group justify="center" gap={8} className={classes.actions}>
            {actions}
          </Group>
        )}

        {footer && <div className={classes.footer}>{footer}</div>}
      </EmptyState>
    </CenteredPage>
  );
};

/**
 * Gravity's centered page: its content stands in the middle of the space under the header. When
 * the content is taller than that space, as on a short phone, it scrolls from the top instead.
 */
const CenteredPage = ({ children }: { children: ReactNode }) => {
  return <div className={classes.page}>{children}</div>;
};

// EmptyState spaces its items evenly; here each item sets its own space, so the mark stands apart and
// the eyebrow sits close to the title. The body spans the column, so a footer form can fill it.
const SPACE_BY_ITEM = () => ({ root: { "--empty-state-gap": "0px" } });
const FULL_WIDTH_BODY = { body: { width: "100%" } };
