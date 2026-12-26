import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";

import { LoadingButton } from "../../LoadingButton.tsx";

import classes from "./ConnectPanel.module.css";

/**
 * One prompt on a page: the service's mark, what connecting it shows (or why it failed), and
 * Connect, or Try again after a failure. `ConnectPrompt` draws it where content needs a service,
 * and `ConnectAllPanel` under its head for each service a run couldn't connect.
 */
export function ConnectLine({
  look,
  sentence,
  label,
  pending,
  error,
  onConnect,
}: {
  /** The service's mark; left out when there's none to draw. */
  look?: { icon: Icon; color: ToolColor } | undefined;
  sentence: string;
  /** The button's name for screen readers, like "Connect Jira". */
  label: string;
  pending: boolean;
  error: string | null;
  onConnect: () => void;
}) {
  const LookIcon = look?.icon;
  return (
    <div className={classes.promptLine} data-connect-line="">
      {LookIcon && look && (
        <LookIcon
          size={16}
          color="var(--tool-color)"
          style={{ ...toolColorVars(look.color), flex: "none" }}
          aria-hidden
        />
      )}
      <Text size="sm" c={error ? "red" : "dimmed"} className={classes.promptText}>
        {error ?? sentence}
      </Text>
      <LoadingButton
        variant="light"
        size="compact-sm"
        radius="md"
        loading={pending}
        loadingLabel="Connecting…"
        onClick={onConnect}
        aria-label={label}
      >
        {error ? "Try again" : "Connect"}
      </LoadingButton>
    </div>
  );
}
