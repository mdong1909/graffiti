import { EstateBackdrop } from "@graffiti/ui/EstateBackdrop";
import { GraffitiLogo } from "@graffiti/ui/GraffitiLogo";
import { Mark } from "@graffiti/ui/Mark";
import type { MarkColor } from "@graffiti/ui/Mark";
import { EmptyState, Group, Loader, Paper, Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { CenteredPage } from "./CenteredPage.tsx";

import classes from "./StatusPage.module.css";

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
  /**
   * Under Graffiti's logo, on a card over the plan of the estate, for someone who may not know whose page it is. The
   * plan covers the nearest positioned ancestor, which has to be isolated (`EstateBackdrop`).
   */
  isOnEstate?: boolean;
  /** The message under the title: a sentence, or paragraphs of their own. */
  children?: ReactNode;
};

/**
 * A whole page that says where things stand, as the shell's error view does: a large mark, a title,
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
  isOnEstate = false,
  children,
}: StatusPageProps) => {
  const status = (
    <EmptyState
      role={role}
      vars={SPACE_BY_ITEM}
      styles={FULL_WIDTH_BODY}
      className={classes.status}
      data-testid={testId}
    >
      <div className={classes.mark}>
        {isRunning ? (
          <Mark color={color} size="lg">
            <Loader size={24} color="currentColor" />
          </Mark>
        ) : (
          <Mark color={color} icon={icon} size="lg" />
        )}
      </div>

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
  );

  if (!isOnEstate) {
    return <CenteredPage>{status}</CenteredPage>;
  }

  return (
    <CenteredPage>
      <EstateBackdrop />
      <GraffitiLogo className={classes.logo} />
      <Paper withBorder radius="lg" shadow="sm" className={classes.card}>
        {status}
      </Paper>
    </CenteredPage>
  );
};

// EmptyState spaces its items evenly; here each item sets its own space, so the mark stands apart and
// the eyebrow sits close to the title. The body spans the column, so a footer form can fill it.
const SPACE_BY_ITEM = () => ({ root: { "--empty-state-gap": "0px" } });
const FULL_WIDTH_BODY = { body: { width: "100%" } };
