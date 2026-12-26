import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { Badge } from "@graffiti/ui/Badge";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Mark } from "@graffiti/ui/Mark";
import { Button, EmptyState, Group, Text } from "@mantine/core";
import {
  ArrowClockwise,
  House,
  LinkBreak,
  LockSimple,
  MegaphoneSimple,
  WarningCircle,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import type { LinkProps } from "@void/react";
import type { ReactNode } from "react";

import { CenteredPage } from "../layouts/CenteredPage.tsx";
import { CopyDebugDetails } from "./CopyDebugDetails.tsx";

import classes from "./ErrorView.module.css";

export interface ErrorViewProps {
  /** The HTTP status, when the failure has one; a component that crashed in the browser does not. */
  status?: number | undefined;
  title: string;
  message: ReactNode;
  /**
   * Technical detail, such as the thrown error's message and stack, shown open beneath the
   * message. Only pass what is safe to show: apps pass it in development.
   */
  detail?: string | null | undefined;
  /** What to quote about this failure: the request's Ray ID, or one made in the browser. */
  reference?: string | null | undefined;
  /** The text Copy debug details copies. Without it the button is left out. */
  debugText?: (() => Promise<string>) | undefined;
  /** Retries. Left out when trying again cannot help, such as a missing page. */
  onRetry?: (() => Promise<void>) | undefined;
  /** Opens the app's way to report it (`ErrorReporting`'s `onReport`). Left out without one. */
  onReport?: (() => void) | undefined;
  /** Where Go home leads. */
  homeHref?: LinkProps["href"] | undefined;
}

type Tone = "missing" | "refused" | "broken";

// Missing is gray: a page that isn't there is a fact, not a warning, and blue would read as a link.
const LOOKS: Record<Tone, { icon: Icon; color: "gray" | "yellow" | "red" }> = {
  missing: { icon: LinkBreak, color: "gray" },
  refused: { icon: LockSimple, color: "yellow" },
  broken: { icon: WarningCircle, color: "red" },
};

function toneFor(status: number | undefined): Tone {
  if (status === 404 || status === 410) {
    return "missing";
  }
  if (status !== undefined && status < 500) {
    return "refused";
  }
  return "broken";
}

/**
 * EmptyState spaces its items evenly; here each item sets its own space, so the tile stands
 * apart and the status line sits close to the title. The body spans the column, so the detail
 * box is as wide as the screen's text whatever the message's length.
 */
const spaceByItem = () => ({ root: { "--empty-state-gap": "0px" } });
const fullWidthBody = { body: { width: "100%" } };

/** The body of every error page: shown inside the shell in place of the page that failed. */
export function ErrorView({
  status,
  title,
  message,
  detail,
  reference,
  debugText,
  onRetry,
  onReport,
  homeHref = "/",
}: ErrorViewProps) {
  const { icon: ToneIcon, color } = LOOKS[toneFor(status)];
  const retry = usePendingAction(async () => {
    await onRetry?.();
  });
  return (
    <CenteredPage>
      <EmptyState role="alert" vars={spaceByItem} styles={fullWidthBody} w="100%" maw={520} py={24}>
        <Mark color={color} icon={ToneIcon} size="lg" style={{ marginBottom: 20 }} />
        {(status !== undefined || reference) && (
          <Group justify="center" gap={8} mb={6}>
            {status !== undefined && <Badge>Error {status}</Badge>}
            {reference && (
              <Text size="xs" lh="md" fw={500} c="dimmed">
                <span className={classes.chrome}>Ref </span>
                <code className={classes.reference}>{reference}</code>
              </Text>
            )}
          </Group>
        )}
        <EmptyState.Title order={1} fz="xl" lh={1.25} c="var(--mantine-color-text)" mb={8}>
          {title}
        </EmptyState.Title>
        <EmptyState.Description fz="sm" maw="none" style={{ textWrapStyle: "balance" }}>
          {message}
        </EmptyState.Description>
        {detail && (
          <pre className={classes.detail}>
            <code>{detail}</code>
          </pre>
        )}
        <Group justify="center" gap={8} mt={24}>
          {onRetry && (
            <LoadingButton
              size="xs"
              onClick={() => retry.run()}
              loading={retry.pending}
              loadingLabel="Retrying…"
              leftSection={<ArrowClockwise size={14} weight="bold" />}
            >
              Try again
            </LoadingButton>
          )}
          {debugText && <CopyDebugDetails text={debugText} />}
          {onReport && (
            <Button
              size="xs"
              variant="subtle"
              onClick={onReport}
              leftSection={<MegaphoneSimple size={14} weight="bold" />}
            >
              Report this
            </Button>
          )}
          <Button
            component={Link}
            href={homeHref}
            size="xs"
            variant="subtle"
            color="gray"
            leftSection={<House size={14} weight="bold" />}
          >
            Go home
          </Button>
        </Group>
      </EmptyState>
    </CenteredPage>
  );
}
