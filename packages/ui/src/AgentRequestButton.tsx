import { TIP_TOOLTIP } from "@graffiti/shared/tip.ts";
import { Button, Tooltip } from "@mantine/core";
import { Link } from "@void/react";
import type { ReactNode } from "react";

import { KeyCaps } from "./KeyCaps.tsx";
import { useHasKeyboard } from "./shortcuts/react.tsx";

import classes from "./RequestCard.module.css";

/**
 * A way to answer a `RequestCard`: `primary` for the answer it expects (Allow, Answer, Send),
 * `default` for the others (Always allow, Deny), `quiet` for a way out (Open worker). `keys` shows
 * the key that answers it on the button, on a device with a keyboard (`useHasKeyboard`), as
 * `ShortcutHint` does; the app binds the key itself. `description` is the
 * engine's own words for the choice (the rule an always-allow adds), shown as its tip, and
 * `disabled` holds an Answer or Send until every required answer is in, and `loading` shows its own
 * answer on its way. With `href` it opens a page instead (Edit on the thread).
 */
export function AgentRequestButton({
  variant = "default",
  keys,
  description,
  disabled = false,
  loading = false,
  href,
  onClick,
  children,
}: {
  variant?: "primary" | "default" | "quiet" | undefined;
  /** The keys that answer it, shown on the button: `["Enter"]`, `["Esc"]`. */
  keys?: ReadonlyArray<string> | undefined;
  /** What answering this way does, as its tip: "Commands starting with git push". */
  description?: string | undefined;
  disabled?: boolean | undefined;
  loading?: boolean | undefined;
  /** The page it opens, for a way to answer somewhere else. */
  href?: string | undefined;
  onClick?: (() => void) | undefined;
  children: ReactNode;
}) {
  const keyboard = useHasKeyboard();
  const look = {
    size: "xs",
    variant: variant === "primary" ? "filled" : variant === "quiet" ? "subtle" : "default",
    ...(variant === "quiet" && { color: "gray" }),
    disabled,
    loading,
  } as const;
  const words = (
    <>
      {children}
      {keys && keyboard && (
        <span className={classes.key}>
          <KeyCaps keys={[...keys]} />
        </span>
      )}
    </>
  );
  const button =
    href === undefined ? (
      <Button {...look} onClick={onClick}>
        {words}
      </Button>
    ) : (
      <Button component={Link} href={href} {...look}>
        {words}
      </Button>
    );
  return description ? (
    <Tooltip label={description} {...TIP_TOOLTIP}>
      {button}
    </Tooltip>
  ) : (
    button
  );
}
