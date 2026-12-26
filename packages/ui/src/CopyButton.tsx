import { COPY_REFUSED } from "@graffiti/shared/copy.ts";
import { ActionIcon, Button, Tooltip, VisuallyHidden } from "@mantine/core";
import type { MantineSize } from "@mantine/core";
import { useClipboard } from "@mantine/hooks";
import { CheckIcon, CopyIcon, WarningIcon } from "@phosphor-icons/react";
import { useEffect } from "react";

/**
 * Copies `value` and says how it went: a check and "Copied" for a moment, or, when the browser
 * blocks the clipboard (plain HTTP, a denied permission), a red warning that stays until the
 * pointer or focus leaves. Mantine's `CopyButton` drops that failure; this wraps its
 * `useClipboard` instead.
 *
 * An icon by default, labeled by `label` as its tooltip and accessible name; `withText` draws a
 * button that says `label`. The outcome is also announced to screen readers.
 */
export function CopyButton({
  value,
  label,
  icon: Icon = CopyIcon,
  withText = false,
  variant,
  size,
  className,
  onCopied,
}: {
  value: string | (() => string);
  icon?: typeof CopyIcon;
  /** What it copies, as an action: "Copy path", "Copy command". */
  label: string;
  /** A button with `label` written on it, rather than an icon. */
  withText?: boolean | undefined;
  /** `subtle` (the default for an icon) or `default` (the default with text). */
  variant?: "subtle" | "default" | undefined;
  size?: MantineSize | number | undefined;
  /** On a `withText` button, for a row that sets its width. */
  className?: string | undefined;
  /** Called once a copy lands, to record it. */
  onCopied?: (() => void) | undefined;
}) {
  const clipboard = useClipboard({ timeout: 1500 });
  const failed = clipboard.error !== null;
  const { copied } = clipboard;
  useEffect(() => {
    if (copied) {
      onCopied?.();
    }
    // Only a new copy is told; `onCopied` is new each render.
  }, [copied]);

  const clearFailure = () => {
    if (failed) {
      clipboard.reset();
    }
  };
  const small =
    withText || size === "xs" || size === "sm" || (typeof size === "number" && size < 32);
  const iconSize = small ? 14 : 16;
  const icon = failed ? (
    <WarningIcon size={iconSize} />
  ) : copied ? (
    <CheckIcon size={iconSize} />
  ) : (
    <Icon size={iconSize} />
  );
  const handlers = {
    onClick: () => clipboard.copy(typeof value === "function" ? value() : value),
    onMouseLeave: clearFailure,
    onBlur: clearFailure,
  };

  const iconColor = failed ? "red" : variant === "default" ? undefined : "gray";
  const button = withText ? (
    <Button
      {...(typeof size !== "number" && { size: size ?? "xs" })}
      variant={failed ? "light" : (variant ?? "default")}
      {...(failed && { color: "red" })}
      leftSection={icon}
      className={className}
      {...handlers}
    >
      {failed ? "Couldn’t copy" : copied ? "Copied" : label}
    </Button>
  ) : (
    <ActionIcon
      {...(size !== undefined && { size })}
      variant={failed ? "light" : (variant ?? "subtle")}
      {...(iconColor !== undefined && { color: iconColor })}
      aria-label={label}
      {...handlers}
    >
      {icon}
    </ActionIcon>
  );

  return (
    <>
      <Tooltip
        label={failed ? COPY_REFUSED : copied ? "Copied" : label}
        withArrow
        {...(failed && { color: "red" })}
        // With text, the tooltip only explains a failure.
        disabled={withText && !failed}
        {...(failed ? { opened: true } : {})}
      >
        {button}
      </Tooltip>
      <VisuallyHidden role="status">
        {failed ? COPY_REFUSED : copied ? "Copied" : ""}
      </VisuallyHidden>
    </>
  );
}
