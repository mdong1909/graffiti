import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import { ActionIcon, SegmentedControl, Text, Tooltip } from "@mantine/core";
import {
  ArrowClockwiseIcon,
  ArrowSquareOutIcon,
  DeviceMobileIcon,
  LockSimpleIcon,
  MonitorIcon,
} from "@phosphor-icons/react";
import type { ReactElement, ReactNode } from "react";

import { ShortcutTooltip } from "./ShortcutTooltip.tsx";
import { StatusDot } from "./StatusDot.tsx";

import classes from "./LivePreview.module.css";

/** The width a live preview draws its page at: the pane's, or a phone's (390px). */
export type LivePreviewWidth = "desktop" | "phone";

/**
 * A web app shown live in a pane: an address bar (reload, the page's host and whether it's live,
 * desktop or phone width, and open in a new tab), the page in a sandboxed frame, and a foot the
 * caller fills, such as where the app runs. The frame allows scripts, forms and the page's own
 * origin, and never top navigation or popups. With `over`, a state such as a stopped server is
 * drawn over the frame, and with no `src` over an empty one.
 *
 * ```tsx
 * <LivePreview
 *   src={href} title="Preview" address="app.preview.example" live
 *   width={width} onWidth={setWidth} reloads={reloads} onReload={reload}
 *   openHref={href} foot={<Text size="xs">Port 41000</Text>}
 * />
 * ```
 */
export function LivePreview({
  src,
  title,
  address,
  live,
  width,
  onWidth,
  reloads,
  onReload,
  openHref,
  over,
  foot,
  reloadShortcut,
  widthShortcut,
}: {
  src: string | null;
  /** The frame's accessible name. */
  title: string;
  address: string;
  live: boolean;
  width: LivePreviewWidth;
  onWidth: (width: LivePreviewWidth) => void;
  /** How many times the page was reloaded: each change loads the frame again. */
  reloads: number;
  onReload: () => void;
  openHref: string | null;
  over?: ReactNode | undefined;
  foot?: ReactNode | undefined;
  /** The keys that reload and switch width, shown in the buttons' tips. */
  reloadShortcut?: Shortcut | undefined;
  widthShortcut?: Shortcut | undefined;
}): ReactElement {
  const reload = (
    <ActionIcon variant="subtle" color="gray" aria-label="Reload" onClick={onReload}>
      <ArrowClockwiseIcon size={16} />
    </ActionIcon>
  );
  const widths = (
    <SegmentedControl
      size="xs"
      value={width}
      onChange={(value) => onWidth(value === "phone" ? "phone" : "desktop")}
      data={[
        { value: "desktop", label: <MonitorIcon size={14} aria-label="Desktop" /> },
        { value: "phone", label: <DeviceMobileIcon size={14} aria-label="Phone" /> },
      ]}
    />
  );

  return (
    <div className={classes.root}>
      <div className={classes.bar}>
        {reloadShortcut === undefined ? (
          <Tooltip label="Reload">{reload}</Tooltip>
        ) : (
          <ShortcutTooltip shortcut={reloadShortcut}>{reload}</ShortcutTooltip>
        )}
        <div className={classes.address}>
          <LockSimpleIcon size={12} aria-label="Signed link" />
          <Text size="xs" truncate className={classes.host}>
            {address}
          </Text>
          <StatusDot
            state={live ? "operational" : "outage"}
            pulse={live}
            size={7}
            label={live ? "Live" : "Not running"}
          />
        </div>
        {widthShortcut === undefined ? (
          widths
        ) : (
          <ShortcutTooltip shortcut={widthShortcut}>{widths}</ShortcutTooltip>
        )}
        <Tooltip label="Open in new tab">
          <ActionIcon
            component="a"
            href={openHref ?? undefined}
            target="_blank"
            rel="noreferrer"
            variant="subtle"
            color="gray"
            aria-label="Open in new tab"
            disabled={openHref === null}
          >
            <ArrowSquareOutIcon size={16} />
          </ActionIcon>
        </Tooltip>
      </div>
      <div className={classes.frame}>
        <div className={classes.viewport} data-width={width}>
          {src === null ? null : (
            <iframe
              key={reloads}
              className={classes.page}
              src={src}
              title={title}
              sandbox="allow-scripts allow-forms allow-same-origin"
            />
          )}
          {over === undefined || over === null ? null : <div className={classes.over}>{over}</div>}
        </div>
      </div>
      {foot === undefined ? null : <div className={classes.foot}>{foot}</div>}
    </div>
  );
}
