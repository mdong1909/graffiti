import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { Paper, Tooltip } from "@mantine/core";
import { PlugIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { Badge } from "../../Badge.tsx";
import { LoadingButton } from "../../LoadingButton.tsx";
import { Mark } from "../../Mark.tsx";
import { OverlapStack } from "../../OverlapStack.tsx";

import classes from "./ConnectPanel.module.css";

export interface ConnectPanelItem {
  key: string;
  label: string;
  icon: Icon;
  color: ToolColor;
}

/** How many marks the panel shows before "+N". */
const SHOWN = 4;

/**
 * The one panel a page shows for what's left to connect: the items' marks, each naming its item on
 * hover, a title and a line under it, one button, and a note that Access asks again every 12 hours
 * until Graffiti's service accounts are approved. It lists no rows: each service on its own is in
 * the header's service list and on Integrations. Drawn through `ConnectAllPanel`.
 */
export function ConnectPanel({
  id,
  items,
  title,
  detail,
  error = false,
  action,
  onIcons,
  renewNote = true,
  children,
}: {
  id?: string;
  items: ReadonlyArray<ConnectPanelItem>;
  title: string;
  detail: ReactNode;
  /** `detail` says something went wrong. */
  error?: boolean;
  action: { label: string; loading: boolean; onClick: () => void };
  /** Makes the icons a button, like one that opens Integrations. */
  onIcons?: { label: string; onClick: () => void } | undefined;
  /** Says Access sessions expire. Off when nothing listed signs in through Access. */
  renewNote?: boolean;
  /** Lines under the head, like the services a run couldn't connect, each with Try again. */
  children?: ReactNode;
}) {
  const icons = (
    <OverlapStack
      of="marks"
      size={28}
      max={SHOWN}
      items={items.map(({ key, label, icon: ItemIcon, color }) => ({
        key,
        name: label,
        mark: (
          <Tooltip label={label}>
            <span className={classes.icon}>
              <Mark color={color} icon={ItemIcon} />
            </span>
          </Tooltip>
        ),
      }))}
      // As a button, it opens every service.
      aria-hidden={onIcons !== undefined}
    />
  );
  return (
    <Paper
      component="section"
      withBorder
      radius="lg"
      id={id}
      className={classes.panel}
      aria-label={title}
      data-connect-panel
    >
      <div className={classes.head}>
        {onIcons ? (
          <Tooltip label={onIcons.label}>
            <button
              type="button"
              className={classes.icons}
              aria-label={onIcons.label}
              onClick={onIcons.onClick}
            >
              {icons}
            </button>
          </Tooltip>
        ) : (
          <span className={classes.icons}>{icons}</span>
        )}
        <div className={classes.text}>
          <span className={classes.title}>{title}</span>
          <span className={classes.detail} data-error={error || undefined}>
            {detail}
          </span>
        </div>
        <div className={classes.action}>
          <LoadingButton
            color="orange"
            size="compact-sm"
            radius="md"
            loading={action.loading}
            loadingLabel="Connecting…"
            leftSection={<PlugIcon size={14} />}
            onClick={action.onClick}
          >
            {action.label}
          </LoadingButton>
        </div>
      </div>
      {children && <div className={classes.lines}>{children}</div>}
      {renewNote && (
        // A div, not a p: the badge renders a div.
        <div className={classes.note}>
          <Badge size="xs" className={classes.noteTag}>
            Alpha
          </Badge>
          Access asks again every 12 hours until service accounts are approved.
        </div>
      )}
    </Paper>
  );
}
